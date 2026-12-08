import {
	Config,
	CONFIG_VERSIONS,
	DeviceInfo,
	ConfigField,
	getLatestConfigVersion,
} from "@/libs/install/config.ts";
import {
	readField,
	readOptionalField,
	SCPAdapter,
	writeField,
} from "@/libs/install/scp";
import { parsePinsDescription, type PinSetting } from "@/libs/install/pins.ts";
import EncLatin1 from "crypto-js/enc-latin1.js";
import MD5 from "crypto-js/md5.js";
import { ESPLoader, LoaderOptions, Transport } from "esptool-js";
import {
	fetchFirmwareReleases,
	loadFirmwareFiles,
	versionsForEnvironment,
	type FirmwareRelease,
} from "@/libs/install/firmware.ts";
import { playErrorSound } from "@/libs/errorSound.ts";
import { startModemSound, stopModemSound } from "@/libs/modemSound.ts";
import { installerMessage } from "@/i18n/index.ts";
import { assign, fromCallback, fromPromise, setup } from "xstate";

// const REGENFASS_BTLE_SVC_CLASS_ID = "6f48ffcd-ee40-41c3-a6c1-5c2f022ef528";

const sleep = (ms: number) =>
	new Promise<void>((res) => setTimeout(() => res(), ms));

// hardReset() taken from https://github.com/esphome/esp-web-tools/blob/df4ae5b0b088a27f8931d2a953ab0882e3263c86/src/util/reset.ts
const hardReset = async (transport: Transport) => {
	console.log("Triggering reset");
	await transport.device.setSignals({
		dataTerminalReady: false,
		requestToSend: true,
	});
	await sleep(250);
	await transport.device.setSignals({
		dataTerminalReady: false,
		requestToSend: false,
	});
	await sleep(250);
	await new Promise((resolve) => setTimeout(resolve, 1000));
};

const loadDeviceInfo = async (connection: SCPAdapter): Promise<DeviceInfo> => {
	const firmwareVersion = await readField(connection, "version");
	console.log("Firmware version:", firmwareVersion);
	const configVersion = +(await readField(connection, "configVersion"));
	console.log("Config version:", configVersion);

	const applicableConfig = CONFIG_VERSIONS.find(
		(v) => v.version === configVersion,
	);
	if (!applicableConfig) {
		throw new Error(
			installerMessage("stateErrors.unknownConfigVersion", {
				configVersion,
			}),
		);
	}

	const config = await applicableConfig.load((field) =>
		readField(connection, field),
	);

	const pins = await loadPins(connection);

	const info: DeviceInfo = {
		configVersion,
		firmwareVersion,
		config,
		pins,
	};

	console.log("Loaded config from device", info);

	return info;
};

const loadPins = async (connection: SCPAdapter): Promise<PinSetting[]> => {
	const description = await readOptionalField(connection, "pins");
	if (!description) return [];

	const pins: PinSetting[] = [];
	for (const pin of parsePinsDescription(description)) {
		const value = await readField(connection, pin.key);
		pins.push({ ...pin, value });
	}
	return pins;
};

const writeConfigFieldsToDevice = async (
	adapter: SCPAdapter,
	config: Config,
	pins: PinSetting[],
	onFieldWritten?: (writtenCount: number, totalFields: number) => void,
): Promise<Config> => {
	const entries: [string, string][] = [
		...Object.entries(config),
		...pins.map((pin): [string, string] => [pin.key, pin.value]),
	];
	const total = entries.length;
	for (let i = 0; i < total; i++) {
		const [key, value] = entries[i]!;
		await writeField(adapter, key, value);
		onFieldWritten?.(i + 1, total);
	}

	return config;
};

const migrateConfiguration = async (
	connection: SCPAdapter,
	desiredVersion: number,
): Promise<DeviceInfo> => {
	const info = await loadDeviceInfo(connection);

	while (info.configVersion < desiredVersion) {
		const nextVersion = info.configVersion + 1;

		const nextConfigVersion = CONFIG_VERSIONS.find(
			(v) => v.version === nextVersion,
		);
		if (!nextConfigVersion) {
			throw new Error(
				installerMessage("stateErrors.migrateFailed", {
					fromVersion: info.configVersion,
					toVersion: nextVersion,
					desiredVersion,
				}),
			);
		}

		info.config = nextConfigVersion.upgrade(info.config) as Config;
		info.configVersion = nextConfigVersion.version;
	}

	return info;
};

export const setupStateMachine = setup({
	types: {
		context: {} as {
			upstreamVersions: string[];
			firmwareReleases: FirmwareRelease[];
			targetEnvironment: string | null;
			// Maybe we should do this as a normal error?
			error: unknown | null;
			connection: readonly [SerialPort, SCPAdapter] | null;
			targetFirmwareVersion: string | null;
			deviceInfo: Partial<DeviceInfo>;
			/** 0–1 while `Config_WritingConfiguration` is active; otherwise `null`. */
			configWriteProgress: number | null;
			/** 0–1 while `Install_Installing` is active; otherwise `null`. */
			installFlashProgress: number | null;
		},
		events: {} as
			| { type: "start.next" }
			| { type: "install.install" }
			| { type: "install.configure" }
			| { type: "install.target_version_selected"; version: string | null }
			| { type: "install.environment_selected"; environment: string | null }
			| {
					type: "config.changeField";
					field: ConfigField;
					value: string;
			  }
			| { type: "pins.changeValue"; key: string; value: string }
			| { type: "config.clear" }
			| { type: "config.loadFromFile"; config: Config; configVersion?: number }
			| { type: "config.write" }
			| { type: "config.next" }
			| { type: "restart" }
			| { type: "configWrite.progress"; progress: number }
			| { type: "configWrite.complete"; output: Config }
			| { type: "configWrite.error"; error: unknown }
			| { type: "installFlash.progress"; progress: number }
			| { type: "installFlash.complete"; output: [string, SCPAdapter] }
			| { type: "installFlash.error"; error: unknown },
	},
	actions: {
		startModemSound: () => {
			startModemSound();
		},
		stopModemSound: () => {
			stopModemSound();
		},
		playErrorSound: () => {
			playErrorSound();
		},
		closeConnection: ({ context }) => {
			context.connection?.[1].stop();
			context.connection?.[0].close();
		},
	},
	actors: {
		checkIfWebSerialIsSupported: fromPromise(
			async () => navigator.serial !== undefined,
		),
		fetchUpstreamVersions: fromPromise(() => fetchFirmwareReleases()),
		requestConnection: fromPromise(async () => {
			const port = await navigator.serial.requestPort({
				// allowedBluetoothServiceClassIds: [REGENFASS_BTLE_SVC_CLASS_ID],
			});

			console.log("opening!");
			await port.open({ baudRate: 115200 });

			const result: [SerialPort, SCPAdapter] = [
				port,
				SCPAdapter.forSerialPort(port),
			];
			return result;
		}),
		installFirmware: fromCallback<
			| { type: "installFlash.progress"; progress: number }
			| { type: "installFlash.complete"; output: [string, SCPAdapter] }
			| { type: "installFlash.error"; error: unknown },
			{ connection: SerialPort; version: string; environment: string }
		>(({ sendBack, input }) => {
			void (async () => {
				const { connection: port, version, environment } = input;
				const fileArray = await loadFirmwareFiles(version, environment);

				await port.close();
				console.log("CLOSED PORT BEFORE FLASHING");

				const transport = new Transport(port, true);

				const espLoaderTerminal = {
					clean() {
						console.clear();
					},
					writeLine(data: unknown) {
						console.log(data);
					},
					write(data: unknown) {
						console.log(data);
					},
				};

				const loaderOpts: LoaderOptions = {
					transport,
					baudrate: 115200,
					romBaudrate: 115200,
					terminal: espLoaderTerminal,
					debugLogging: true,
					// romBaudrate:
				};
				const esploader = new ESPLoader(loaderOpts);

				let installError: unknown = null;

				try {
					const chip = await esploader.main();
					console.log(chip);

					const fileCount = fileArray.length;

					await esploader.writeFlash({
						fileArray,
						eraseAll: false,
						compress: true,
						reportProgress: (fileIndex, written, total) => {
							console.log(`file ${fileIndex}: ${written}/${total} bytes`);
							const ratio =
								(fileIndex + (total > 0 ? written / total : 0)) / fileCount;
							const progress = Math.min(1, Math.max(0, ratio));
							sendBack({ type: "installFlash.progress", progress });
						},
						calculateMD5Hash: (image) => MD5(EncLatin1.parse(image)).toString(),
						flashMode: "keep",
						flashFreq: "keep",
						flashSize: "keep",
					});
					await esploader.after();
				} catch (error) {
					console.error("installing failed:", error);
					installError = error;
				} finally {
					await hardReset(transport);
					await transport.disconnect();
					console.log("DISCONNECTED TRANSPORT AFTER FLASHING");
				}

				if (installError !== null) {
					sendBack({ type: "installFlash.error", error: installError });
					return;
				}

				try {
					await sleep(1000);
					await port.open({ baudRate: 115200 });
					console.log("REOPENED PORT AFTER FLASHING");

					await sleep(1000);
					const adapter = SCPAdapter.forSerialPort(port);
					const tuple: [string, SCPAdapter] = [version, adapter];
					sendBack({ type: "installFlash.complete", output: tuple });
				} catch (error) {
					console.error("installing failed after flash:", error);
					sendBack({ type: "installFlash.error", error });
				}
			})().catch((error: unknown) => {
				sendBack({ type: "installFlash.error", error });
			});

			return () => {};
		}),
		loadDeviceInfo: fromPromise<DeviceInfo, { connection: SCPAdapter }>(
			({ input: { connection } }) => loadDeviceInfo(connection),
		),
		migrateConfiguration: fromPromise<
			DeviceInfo,
			{ connection: SCPAdapter; desiredVersion: number }
		>(({ input: { connection, desiredVersion } }) =>
			migrateConfiguration(connection, desiredVersion),
		),
		writeConfiguration: fromCallback<
			{ type: string },
			{ connection: SCPAdapter; configuration: Config; pins: PinSetting[] }
		>(({ sendBack, input }) => {
			void (async () => {
				try {
					if (
						Object.keys(input.configuration).length === 0 &&
						input.pins.length === 0
					) {
						sendBack({ type: "configWrite.progress", progress: 1 });
					} else {
						await writeConfigFieldsToDevice(
							input.connection,
							input.configuration,
							input.pins,
							(written, total) => {
								sendBack({
									type: "configWrite.progress",
									progress: total > 0 ? written / total : 1,
								});
							},
						);
					}
					sendBack({
						type: "configWrite.complete",
						output: input.configuration,
					});
				} catch (error) {
					sendBack({ type: "configWrite.error", error });
				}
			})();

			return () => {};
		}),
	},
	guards: {
		webSerialSupported: () => navigator.serial !== undefined,
		webSerialNotSupported: () => navigator.serial === undefined,
		alreadyInstalledOnDevice: ({ context }) =>
			context.deviceInfo.firmwareVersion !== undefined,
		targetFirmwareVersionSet: ({ context }) =>
			context.targetFirmwareVersion !== null &&
			versionsForEnvironment(
				context.firmwareReleases,
				context.targetEnvironment,
			).includes(context.targetFirmwareVersion),
	},
}).createMachine({
	/** @xstate-layout N4IgpgJg5mDOIC5SzAFwK4AcB0BlVAhgE6oD6AwgBZgDGA1gJYB2UA6mAEa5hEMEA2uLJgD2JAMQQRTMNmYA3EXVkoMOfMTJVajFuy48+g4WNQIFImgVQNpAbQAMAXUdPEoUbAY3p7kAA9EABYARgAmbFCwgGYwhzCggE4ggA4ANmi0gBoQAE9gmOwAVgB2DISHVKK0sqCAXzqc1Sw8QhIKanpmNk5uXgEhTFEJKRk5JkVlbGb1Nq1O3R6DfuMh03MJy2tbJlc7ELckEE9vHb9AhCjI8Nj4pNSM7LzEIursaMS09JKghxDSooNJpoFoadoAMTQNEoAFVMLBUEQwAQALYANR4XmksEk0lkFimM1amlIkNQ0LhCKRqIxRCxTFgG0UVh8u2crj8J1Z50Q4Qc0WKIS+JX5SQcRWi0Ry+QQYSKiWwiQ+KTiiUSMXFkqBICJYLIZIp8MRyPRmJ2OJ4RDE2Ew-GsADMxCjpiDZiSDbCjdTTXTzUytqy9s5OSIvNyjhc+QKikKUiLomKJVLnpd-tgwmkgmlPkVQiUQkFC9rdXNSKwCKcWOCxDCUERxAjNNgaNIbEx0GAOUcuWcI7y0pniokSqUUmqvrnkzKwikHIqsyUR0FJSEHA4UsXXdhyNIZDQtLvaG2oLixgSVFud0w9wfr0fuv6WTsg4cPKHTr4+7KHIvsIuEkUKQhJK-LJNKvIqtg6RASkHxpGEwFhIkm5qNuh77hQ6HHuIlrWraDpOi6qFXjemF3vuD4WE+9jssG3bvuGoAXHEv7-kEgHAdEoFBOBso-NgiFFHKXwhCkErIdqTAiBAcB+DMIZhr2TGIAAtE8MoqUUipqmqs7JAuQkScCqF6h0OjdPofRGIMwyoApH5MDyCBqgJM7qkqcYxrBU4vB8f4cfE6o-CKRk6lupkepSxo0ma2L2YxASIOqKTFCUiRASKA4riUvHKtg8HyrcNRpKuCYoaCpblpWUDVkQtY8PFSmJQgBavOmQQIaqIQlHEma8TOc4qiqiTxOk1QldE5U4CRR5kTe3SNZ+yktcN2B-EBRTikhGaAf1pSRB5i4lLBQl-JNjRhcRWGkAASsiEDdLS9KLY5X4agK0QFp8XFhL97H9fy-k1JkKTQdEZRTdgACSDKEPw-BlhWx61TDjbw9s0gALJoJQ0lUCIDA0GAL1OR1uXilB66pGEaVquKgIXUSqNwwjVXIzWmBQEQBAyVe9oMEQKIY69b6KUtzVvKD3VVFLKrLrx8aRH8PzdelPXDpDzMCAjWvwwt9FiyLzUFiE+UFrTP5pEm6W8aJaTvNEKqLsBw6OyUmuw9rpBwhA2wsCTX4m-lgFxLEZTqnERS5YOSGlHbIoIT1HtowjmMMFzftQHz6foNzCU9uLFwjWtpQlLEs6g79ju8ZmQSKq14rJXmG6M5e0j81ApAADIiDz3TZ1AufCwHy1Ku8m2JN1VdBGlWa8R1ETHbH7G-EJ6T1K3V1MB3pAAKIPceI-G1miqzgZ0SvPEI7z0B6YimvZcfGqI6QwPZa8MeA9D-nDFNUX9shG6mJWIXwszLh4imcIJQoKbQTskeCNRSiQ3BMwBgsBKCkFwLjAA7t0AAcmAfwqB8BgHhEfC4cYoJu0AhkY6rwhT9ULFBOUMYuKrnFH8DexkWgoKYGgjBWCRC4JYLvIgVoiDkMQO9d4X0MjxD+lHFM4DFSahVJtAcM9zoNCAA */
	id: "setup",
	initial: "Start_CheckingWebSerialSupport",
	context: {
		upstreamVersions: [],
		firmwareReleases: [],
		targetEnvironment: null,
		error: null,
		connection: null,
		deviceInfo: {},
		targetFirmwareVersion: null,
		configWriteProgress: null,
		installFlashProgress: null,
	},
	exit: ({ context }) => {
		context.connection?.[1].stop();
		context.connection?.[0].close();
	},
	states: {
		Start_CheckingWebSerialSupport: {
			invoke: {
				src: "checkIfWebSerialIsSupported",
				onDone: [
					{
						target: "Start_FetchUpstreamVersions",
						guard: "webSerialSupported",
					},
					{
						target: "Finish_ShowingError",
						guard: "webSerialNotSupported",
						actions: assign({
							error: () => installerMessage("stateErrors.unsupportedBrowser"),
						}),
					},
				],
			},
		},
		Start_FetchUpstreamVersions: {
			invoke: {
				src: "fetchUpstreamVersions",
				onDone: {
					target: "Start_WaitingForUser",
					actions: assign({
						firmwareReleases: ({ event: { output } }) => output,
					}),
				},
				onError: {
					target: "Finish_ShowingError",
					actions: assign({
						error: ({ event: { error } }) => error,
					}),
				},
			},
		},

		Start_WaitingForUser: {
			on: {
				"start.next": {
					target: "Connect_Connecting",
				},
			},
		},

		Connect_Connecting: {
			invoke: {
				src: "requestConnection",
				onDone: {
					target: "Connect_ReadingVersion",
					actions: assign({
						connection: ({ event: { output } }) => output,
					}),
				},
				onError: {
					target: "Finish_ShowingError",
					actions: assign({
						error: ({ event: { error } }) => error,
					}),
				},
			},
		},
		Connect_ReadingVersion: {
			invoke: {
				src: "loadDeviceInfo",
				input: ({ context: { connection } }) => ({
					connection: connection![1],
				}),
				onDone: {
					target: "Install_WaitingForInstallationMethodChoice",
					actions: assign({
						deviceInfo: ({ event: { output } }) => output,
					}),
				},
				onError: {
					target: "Install_WaitingForInstallationMethodChoice",
					actions: assign({
						deviceInfo: {
							firmwareVersion: undefined,
							configVersion: 0,
							config: {
								appEUI: "",
								appKey: "",
								devEUI: "",
							},
							pins: [],
						},
					}),
				},
			},
		},

		Install_WaitingForInstallationMethodChoice: {
			on: {
				"install.configure": [
					{
						guard: "alreadyInstalledOnDevice",
						target: "Install_MigratingConfiguration",
					},
				],
				"install.install": [
					{
						guard: "targetFirmwareVersionSet",
						target: "Install_Installing",
					},
				],
				"install.environment_selected": {
					actions: assign({
						targetEnvironment: ({ event }) => event.environment,
						targetFirmwareVersion: () => null,
						upstreamVersions: ({ context, event }) =>
							versionsForEnvironment(
								context.firmwareReleases,
								event.environment,
							),
					}),
				},
				"install.target_version_selected": {
					actions: assign({
						targetFirmwareVersion: (ctx) => ctx.event.version,
					}),
				},
			},
		},

		Install_Installing: {
			entry: [
				assign({
					installFlashProgress: () => 0,
				}),
				"startModemSound",
			],
			exit: [
				assign({
					installFlashProgress: () => null,
				}),
				"stopModemSound",
			],
			invoke: {
				src: "installFirmware",
				input: ({
					context: { connection, targetFirmwareVersion, targetEnvironment },
				}) => ({
					connection: connection![0],
					version: targetFirmwareVersion!,
					environment: targetEnvironment!,
				}),
			},
			on: {
				"installFlash.progress": {
					actions: assign({
						installFlashProgress: ({ event }) => event.progress,
					}),
				},
				"installFlash.complete": {
					target: "Install_MigratingConfiguration",
					actions: assign({
						deviceInfo: ({ event, context: { deviceInfo } }) => {
							const output = event.output;
							return {
								config:
									deviceInfo.config ??
									getLatestConfigVersion().getDefaultValues(),
								configVersion:
									deviceInfo.configVersion ?? getLatestConfigVersion().version,
								firmwareVersion: output[0],
								pins: deviceInfo.pins ?? [],
							};
						},
						connection: ({ context: { connection }, event }) => {
							const output = event.output;
							const result: [SerialPort, SCPAdapter] = [
								connection![0],
								output[1],
							];
							return result;
						},
					}),
				},
				"installFlash.error": {
					target: "Finish_ShowingError",
					actions: assign({
						error: ({ event }) => event.error,
					}),
				},
			},
		},

		Install_MigratingConfiguration: {
			invoke: {
				src: "migrateConfiguration",
				input: ({ context: { connection, deviceInfo } }) => ({
					connection: connection![1],
					desiredVersion: deviceInfo.configVersion!,
				}),
				onDone: {
					target: "Config_Editing",
					actions: assign({
						deviceInfo: ({ event: { output } }) => output,
					}),
				},
				onError: {
					target: "Finish_ShowingError",
					actions: assign({
						error: ({ event: { error } }) => error,
					}),
				},
			},
		},

		Config_Editing: {
			on: {
				"config.changeField": {
					actions: assign(({ event, context: { deviceInfo } }) => ({
						deviceInfo: {
							...deviceInfo,
							config: {
								...deviceInfo.config!,
								[event.field]: event.value,
							},
						},
					})),
				},
				"pins.changeValue": {
					actions: assign(({ event, context: { deviceInfo } }) => ({
						deviceInfo: {
							...deviceInfo,
							pins: (deviceInfo.pins ?? []).map((pin) =>
								pin.key === event.key ? { ...pin, value: event.value } : pin,
							),
						},
					})),
				},
				"config.clear": {
					actions: assign({
						deviceInfo: ({ context: { deviceInfo } }) => {
							const applicableConfig = CONFIG_VERSIONS.find(
								(v) => v.version === deviceInfo.configVersion,
							);
							if (!applicableConfig) throw new Error("should never happen");

							return {
								...deviceInfo,
								config: applicableConfig?.getDefaultValues(),
								pins: (deviceInfo.pins ?? []).map((pin) => ({
									...pin,
									value: "",
								})),
							};
						},
					}),
				},
				"config.loadFromFile": {
					actions: assign({
						deviceInfo: ({
							event: { config, configVersion },
							context: { deviceInfo },
						}) => ({
							...deviceInfo,
							config,
							...(configVersion != null ? { configVersion } : {}),
						}),
					}),
				},
				"config.next": {
					target: "Config_WritingConfiguration",
				},
			},
		},
		Config_WritingConfiguration: {
			entry: [
				assign({
					configWriteProgress: () => 0,
				}),
				"startModemSound",
			],
			exit: [
				assign({
					configWriteProgress: () => null,
				}),
				"stopModemSound",
			],
			invoke: {
				src: "writeConfiguration",
				input: ({ context: { connection, deviceInfo } }) => ({
					configuration: deviceInfo.config!,
					pins: deviceInfo.pins ?? [],
					connection: connection![1],
				}),
			},
			on: {
				"configWrite.progress": {
					actions: assign({
						configWriteProgress: ({ event }) => event.progress,
					}),
				},
				"configWrite.complete": {
					target: "Finish_ShowingNextSteps",
				},
				"configWrite.error": {
					target: "Finish_ShowingError",
					actions: assign({
						error: ({ event }) => event.error,
					}),
				},
			},
		},

		Finish_ShowingNextSteps: {
			// TODO: When we're done with the cloud, we need the onboarding to continue here
			on: {
				restart: {
					target: "Start_CheckingWebSerialSupport",
					actions: [
						"closeConnection",
						assign({
							upstreamVersions: () => [],
							firmwareReleases: () => [],
							targetEnvironment: () => null,
							error: () => null,
							connection: () => null,
							deviceInfo: () => ({}),
							targetFirmwareVersion: () => null,
							configWriteProgress: () => null,
							installFlashProgress: () => null,
						}),
					],
				},
			},
		},
		Finish_ShowingError: {
			entry: "playErrorSound",
			on: {
				restart: {
					target: "Start_WaitingForUser",
					actions: assign({
						error: () => null,
						upstreamVersions: () => [],
						targetEnvironment: () => null,
						connection: () => null,
						targetFirmwareVersion: () => null,
						deviceInfo: (ctx) => ctx.context.deviceInfo,
					}),
				},
			},
		},
	},
});
