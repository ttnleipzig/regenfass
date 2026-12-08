import IconClearAll from "lucide-solid/icons/list-x";
import IconDeviceFloppy from "lucide-solid/icons/save";
import IconFileExport from "lucide-solid/icons/file-output";
import IconFileImport from "lucide-solid/icons/file-input";
import { copyTextToClipboard } from "@/libs/copyToClipboard.ts";
import {
	ConfigFileError,
	downloadConfigAsJson,
	readConfigFromFile,
} from "@/libs/downloadConfig.ts";
import { playErrorSound } from "@/libs/errorSound.ts";
import BiRegularClipboard from "lucide-solid/icons/clipboard";
import BiRegularX from "lucide-solid/icons/x";
import { For, Show, createSignal, onCleanup } from "solid-js";
import {
	AlertDescription,
	AlertInline,
	AlertTitle,
	TextFieldHex,
	Button,
	TextFieldDescription,
	TextFieldErrorMessage,
	TextFieldInput,
	TextFieldLabel,
	TextFieldRoot,
} from "@regenfass/brand";
import {
	OTPField,
	OTPFieldGroup,
	OTPFieldInput,
	OTPFieldSlot,
} from "@regenfass/brand";
import { useInstallerT } from "@/i18n/index.ts";
import {
	isValidPinValue,
	normalizePinValue,
	type PinSetting,
} from "@/libs/install/pins.ts";

interface StepProps {
	state: any;
	emitEvent: (event: any) => void;
}

type HexOtp16Field = "appEUI" | "devEUI";

function HexOtp16(props: {
	labelText: string;
	inputId: string;
	field: HexOtp16Field;
	value: string;
	onValueChange: (value: string) => void;
	showCopyButton?: boolean;
}) {
	const t = useInstallerT();
	const [copied, setCopied] = createSignal(false);
	let copiedTimeout: ReturnType<typeof setTimeout> | undefined;

	const copyToClipboard = async () => {
		if (!props.value) return;
		const ok = await copyTextToClipboard(props.value.toUpperCase());
		if (!ok) {
			console.error(`Failed to copy ${props.labelText}`);
			return;
		}
		setCopied(true);
		clearTimeout(copiedTimeout);
		copiedTimeout = setTimeout(() => setCopied(false), 2000);
	};

	onCleanup(() => {
		clearTimeout(copiedTimeout);
	});

	const copyLabel = () =>
		copied()
			? t("configEditing.copied", { label: props.labelText })
			: t("configEditing.copyToClipboard", { label: props.labelText });

	return (
		<>
			<label
				class="block text-sm font-medium leading-none tracking-tight text-foreground"
				for={props.inputId}
			>
				<span class="font-mono text-xs uppercase text-muted-foreground">
					{props.labelText}
				</span>
			</label>
			<div class="mt-2 flex items-center gap-1.5">
				<OTPField
					class="gap-1.5"
					maxLength={16}
					value={props.value}
					onValueChange={props.onValueChange}
				>
					<OTPFieldInput
						id={props.inputId}
						name={props.field}
						pattern="^[0-9A-Fa-f]*$"
						autocomplete="off"
					/>
					<For each={[0, 2, 4, 6, 8, 10, 12, 14]}>
						{(pairStart) => (
							<OTPFieldGroup>
								<OTPFieldSlot index={pairStart} />
								<OTPFieldSlot index={pairStart + 1} />
							</OTPFieldGroup>
						)}
					</For>
				</OTPField>
				<Show when={props.showCopyButton}>
					<Button
						type="button"
						variant="ghost"
						size="icon"
						class="h-9 w-9 shrink-0 text-muted-foreground"
						disabled={!props.value}
						aria-label={copyLabel()}
						onClick={copyToClipboard}
					>
						<BiRegularClipboard aria-hidden={true} size={16} />
					</Button>
				</Show>
				<Show when={props.value}>
					<Button
						type="button"
						variant="ghost"
						size="icon"
						class="h-9 w-9 shrink-0 text-muted-foreground"
						aria-label={t("configEditing.clearField", {
							label: props.labelText,
						})}
						onClick={() => props.onValueChange("")}
					>
						<BiRegularX aria-hidden={true} size={16} />
					</Button>
				</Show>
			</div>
		</>
	);
}

const KNOWN_PIN_LABELS = ["hcsr04TriggerPin", "hcsr04EchoPin"] as const;
type KnownPinLabel = (typeof KNOWN_PIN_LABELS)[number];

const isKnownPinLabel = (key: string): key is KnownPinLabel =>
	(KNOWN_PIN_LABELS as readonly string[]).includes(key);

function PinField(props: {
	pin: PinSetting;
	onValueChange: (value: string) => void;
}) {
	const t = useInstallerT();
	const inputId = () => `pin-${props.pin.key}`;
	const label = () =>
		isKnownPinLabel(props.pin.key)
			? t(`configEditing.pinLabels.${props.pin.key}`)
			: props.pin.key;
	const invalid = () => !isValidPinValue(props.pin.value);
	const hint = () =>
		props.pin.defaultPin === null
			? t("configEditing.pinNoDefaultHint")
			: t("configEditing.pinDefaultHint", { pin: props.pin.defaultPin });

	return (
		<TextFieldRoot
			class="space-y-2"
			value={props.pin.value}
			onChange={(value) => props.onValueChange(normalizePinValue(value))}
			validationState={invalid() ? "invalid" : "valid"}
		>
			<TextFieldLabel for={inputId()}>
				<span class="font-mono text-xs text-muted-foreground">{label()}</span>
			</TextFieldLabel>
			<TextFieldInput
				id={inputId()}
				name={props.pin.key}
				class="max-w-[12rem] font-mono"
				inputMode="numeric"
				autocomplete="off"
				placeholder={
					props.pin.defaultPin === null
						? t("configEditing.pinPlaceholderNoDefault")
						: t("configEditing.pinPlaceholderDefault", {
								pin: props.pin.defaultPin,
							})
				}
			/>
			<Show when={!invalid()}>
				<TextFieldDescription>{hint()}</TextFieldDescription>
			</Show>
			<TextFieldErrorMessage>{t("configEditing.pinInvalid")}</TextFieldErrorMessage>
		</TextFieldRoot>
	);
}

export default function StepConfigEditing(props: StepProps) {
	const t = useInstallerT();
	const pins = (): PinSetting[] => props.state.context.deviceInfo.pins ?? [];
	const pinsValid = () => pins().every((pin) => isValidPinValue(pin.value));
	const [importError, setImportError] = createSignal<string | null>(null);
	let fileInputRef: HTMLInputElement | undefined;

	const handleLoadFromFileClick = () => {
		setImportError(null);
		fileInputRef?.click();
	};

	const handleFileInputChange = async (event: Event) => {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;

		setImportError(null);
		try {
			const { config, configVersion } = await readConfigFromFile(file);
			props.emitEvent({
				type: "config.loadFromFile",
				config,
				...(configVersion != null ? { configVersion } : {}),
			});
		} catch (error) {
			playErrorSound();
			if (error instanceof ConfigFileError) {
				setImportError(error.message);
			} else {
				setImportError(t("configEditing.couldNotReadFile"));
			}
		} finally {
			input.value = "";
		}
	};

	return (
		<div class="rounded-xl border border-border bg-card p-6 shadow-sm ring-1 ring-border/50 dark:ring-border/80">
			<header class="mb-6 space-y-1.5 border-b border-border pb-5">
				<h2 class="text-base font-semibold leading-tight tracking-tight text-foreground">
					{t("configEditing.heading")}
				</h2>
				<p class="max-w-prose text-sm leading-relaxed text-muted-foreground">
					{t("configEditing.description")}
				</p>
			</header>

			<div class="space-y-6">
				{/* TODO: Autogenerate fields from ConfigV<T> objects */}
				<TextFieldRoot class="space-y-0">
					<HexOtp16
						labelText={t("configEditing.fieldAppEui")}
						inputId="appEUI-otp"
						field="appEUI"
						value={props.state.context.deviceInfo.config.appEUI}
						showCopyButton
						onValueChange={(value) =>
							props.emitEvent({
								type: "config.changeField",
								field: "appEUI",
								value,
							})
						}
					/>
				</TextFieldRoot>

				<TextFieldRoot class="space-y-0">
					<HexOtp16
						labelText={t("configEditing.fieldDevEui")}
						inputId="devEUI-otp"
						field="devEUI"
						value={props.state.context.deviceInfo.config.devEUI}
						showCopyButton
						onValueChange={(value) =>
							props.emitEvent({
								type: "config.changeField",
								field: "devEUI",
								value,
							})
						}
					/>
				</TextFieldRoot>

				<TextFieldRoot class="space-y-0">
					<label
						class="block text-sm font-medium leading-none tracking-tight text-foreground"
						for="appKey-input"
					>
						<span class="font-mono text-xs uppercase text-muted-foreground">
							{t("configEditing.fieldAppKey")}
						</span>
					</label>
					<div class="mt-2">
						<TextFieldHex
							id="appKey-input"
							name="appKey"
							value={props.state.context.deviceInfo.config.appKey ?? ""}
							showCopyButton
							showResetButton
							onCanonicalChange={(next) => {
								if (next !== (props.state.context.deviceInfo.config.appKey ?? "")) {
									props.emitEvent({
										type: "config.changeField",
										field: "appKey",
										value: next,
									});
								}
							}}
						/>
					</div>
				</TextFieldRoot>
			</div>

			<Show when={pins().length > 0}>
				<section
					class="mt-8 space-y-6 border-t border-border pt-6"
					aria-labelledby="pins-heading"
				>
					<div class="space-y-1.5">
						<h3
							id="pins-heading"
							class="text-sm font-semibold leading-tight tracking-tight text-foreground"
						>
							{t("configEditing.pinsHeading")}
						</h3>
						<p class="max-w-prose text-sm leading-relaxed text-muted-foreground">
							{t("configEditing.pinsDescription")}
						</p>
					</div>
					<For each={pins()}>
						{(pin) => (
							<PinField
								pin={pin}
								onValueChange={(value) =>
									props.emitEvent({
										type: "pins.changeValue",
										key: pin.key,
										value,
									})
								}
							/>
						)}
					</For>
				</section>
			</Show>

			<Show when={importError()}>
				{(message) => (
					<AlertInline variant="destructive" class="mt-6">
						<AlertTitle>{t("configEditing.importErrorTitle")}</AlertTitle>
						<AlertDescription>{message()}</AlertDescription>
					</AlertInline>
				)}
			</Show>

			<input
				ref={fileInputRef}
				type="file"
				accept=".json,application/json"
				class="sr-only"
				aria-label={t("configEditing.loadFromFileAriaLabel")}
				onChange={handleFileInputChange}
			/>

			<footer class="mt-8 flex flex-col gap-4 border-t border-border pt-6 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
				<div class="flex flex-wrap gap-2">
					<Button
						class="gap-1.5"
						variant="outline"
						size="sm"
						onClick={() => props.emitEvent({ type: "config.clear" })}
					>
						<IconClearAll aria-hidden={true} size={16} strokeWidth={1.75} />
						{t("configEditing.clear")}
					</Button>
					<Button
						class="gap-1.5"
						variant="outline"
						size="sm"
						onClick={handleLoadFromFileClick}
					>
						<IconFileImport aria-hidden={true} size={16} strokeWidth={1.75} />
						{t("configEditing.loadFromFile")}
					</Button>
					<Button
						class="gap-1.5"
						variant="outline"
						size="sm"
						onClick={() =>
							downloadConfigAsJson(
								props.state.context.deviceInfo.config,
								props.state.context.deviceInfo.configVersion,
							)
						}
					>
						<IconFileExport aria-hidden={true} size={16} strokeWidth={1.75} />
						{t("configEditing.saveToFile")}
					</Button>
				</div>
				<Button
					class="gap-1.5 sm:min-w-[7rem]"
					disabled={!pinsValid()}
					onClick={() => props.emitEvent({ type: "config.next" })}
				>
					<IconDeviceFloppy aria-hidden={true} size={16} strokeWidth={1.75} />
					{t("configEditing.saveToDevice")}
				</Button>
			</footer>
		</div>
	);
}
