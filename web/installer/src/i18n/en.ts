export type InstallerDictionary = {
	installationSteps: { connect: string; chooseMethod: string; flash: string };
	shared: {
		paginatorTitle: string;
		paginatorListAriaLabel: string;
		uploadProgress: string;
		progressPercent: string;
	};
	startCheckingWebSerialSupport: { title: string; description: string };
	startFetchUpstreamVersions: { title: string; description: string };
	startWaitingForUser: {
		heading: string;
		introBeforeTtn: string;
		brandTheThingsNetwork: string;
		introVia: string;
		brandLoRaWAN: string;
		introAfterLorawan: string;
		alertTitle: string;
		alertDescription: string;
		helpText: string;
		helpDocs: string;
		helpHomepage: string;
		helpMatrix: string;
		next: string;
	};
	connectConnecting: { title: string; description: string };
	connectReadingVersion: { title: string; description: string };
	installWaitingForInstallationMethodChoice: {
		alertTitle: string;
		alertDescription: string;
		install: string;
		configure: string;
		versionSelectPlaceholder: string;
		environmentSelectPlaceholder: string;
		noFirmwareAvailable: string;
	};
	installInstalling: {
		titleInProgress: string;
		titleComplete: string;
		descriptionInProgress: string;
		progressAriaLabel: string;
		successTitle: string;
		successBody: string;
		successNext: string;
	};
	installMigratingConfiguration: { title: string; description: string };
	configEditing: {
		heading: string;
		description: string;
		fieldAppEui: string;
		fieldDevEui: string;
		fieldAppKey: string;
		copyToClipboard: string;
		copied: string;
		clearField: string;
		importErrorTitle: string;
		couldNotReadFile: string;
		loadFromFileAriaLabel: string;
		clear: string;
		loadFromFile: string;
		saveToFile: string;
		saveToDevice: string;
		pinsHeading: string;
		pinsDescription: string;
		pinLabels: {
			hcsr04TriggerPin: string;
			hcsr04EchoPin: string;
		};
		pinPlaceholderDefault: string;
		pinPlaceholderNoDefault: string;
		pinDefaultHint: string;
		pinNoDefaultHint: string;
		pinInvalid: string;
	};
	configWritingConfiguration: { title: string; description: string };
	finishShowingNextSteps: {
		title: string;
		body: string;
		anotherDevice: string;
		flashAnotherDevice: string;
	};
	finishShowingError: {
		title: string;
		usbTitle: string;
		usbDescription: string;
		restart: string;
	};
	stateErrors: {
		unsupportedBrowser: string;
		unknownConfigVersion: string;
		migrateFailed: string;
	};
	configFileErrors: {
		invalidJson: string;
		missingOrInvalidField: string;
		appEuiLength: string;
		devEuiLength: string;
		appKeyLength: string;
		configVersionMustBeNumber: string;
		unsupportedConfigVersion: string;
	};
};

export const installerDictEn: InstallerDictionary = {
	installationSteps: {
		connect:
			"First connect your controller over USB, choose the device type, then read the firmware version from the device.",
		chooseMethod:
			"Pick a firmware version from the list, then choose Install or Configure.",
		flash: "Wait while the installer flashes firmware to your device.",
	},
	shared: {
		paginatorTitle: "Installation",
		paginatorListAriaLabel: "Installation steps",
		uploadProgress: "Upload progress",
		progressPercent: "{{percent}} percent",
	},
	startCheckingWebSerialSupport: {
		title: "Checking Web Serial support",
		description:
			"We are verifying that your browser supports the Web Serial API.",
	},
	startFetchUpstreamVersions: {
		title: "Fetching versions",
		description: "Getting the latest available firmware versions.",
	},
	startWaitingForUser: {
		heading: "Hi there! 👋",
		introBeforeTtn:
			"This project measures water levels in tanks and barrels and sends the readings to a server. An ultrasonic sensor such as the HC-SR04 can be used for level measurement; we support different sensors and show their data in a dashboard. The data is sent to",
		brandTheThingsNetwork: "The Things Network",
		introVia: "via a",
		brandLoRaWAN: "LoRaWAN",
		introAfterLorawan: "gateway.",
		alertTitle: "To get started, confirm the connection",
		alertDescription: "Connect your controller over USB, then confirm to continue.",
		helpText: "Need help? Find more information here:",
		helpDocs: "documentation",
		helpHomepage: "homepage",
		helpMatrix: "Matrix channel",
		next: "Next",
	},
	connectConnecting: {
		title: "Connecting",
		description: "Trying to connect to your device.",
	},
	connectReadingVersion: {
		title: "Reading firmware version",
		description: "Gathering device information.",
	},
	installWaitingForInstallationMethodChoice: {
		alertTitle: "Choose installation method",
		alertDescription: "Install fresh or update existing firmware.",
		install: "Install",
		configure: "Configure",
		versionSelectPlaceholder: "Select a version",
		environmentSelectPlaceholder: "Select board and sensor",
		noFirmwareAvailable: "No firmware release is available for this board and sensor yet.",
	},
	installInstalling: {
		titleInProgress: "Installing firmware",
		titleComplete: "Installation complete",
		descriptionInProgress:
			"Firmware is being written to the microcontroller over USB—please keep the cable connected until this finishes.",
		progressAriaLabel: "Firmware installation progress",
		successTitle: "Installation successful",
		successBody: "The firmware was installed successfully.",
		successNext:
			"The next step is configuration. You will be taken there automatically in a moment.",
	},
	installMigratingConfiguration: {
		title: "Migrating configuration",
		description: "Keeping your settings safe.",
	},
	configEditing: {
		heading: "Device credentials",
		description:
			"These values identify your device on the network. Use hex digits only; the app key stays hidden until you choose to reveal it.",
		fieldAppEui: "appEUI",
		fieldDevEui: "devEUI",
		fieldAppKey: "appKey",
		copyToClipboard: "Copy {{label}} to clipboard",
		copied: "Copied {{label}}",
		clearField: "Clear {{label}}",
		importErrorTitle: "Could not load configuration",
		couldNotReadFile: "Could not read the configuration file.",
		loadFromFileAriaLabel: "Load configuration from JSON file",
		clear: "clear",
		loadFromFile: "load from file",
		saveToFile: "save to file",
		saveToDevice: "Save to device",
		pinsHeading: "Sensor pins",
		pinsDescription:
			"The GPIO each sensor is wired to. You only need to change these if your wiring differs from the standard setup for this board.",
		pinLabels: {
			hcsr04TriggerPin: "HC-SR04 trigger",
			hcsr04EchoPin: "HC-SR04 echo",
		},
		pinPlaceholderDefault: "Default: {{pin}}",
		pinPlaceholderNoDefault: "Not connected",
		pinDefaultHint:
			"Leave empty to use the board default (GPIO {{pin}}), or enter “none” to turn it off.",
		pinNoDefaultHint:
			"Enter the GPIO number the sensor is connected to. Leave empty to keep it off.",
		pinInvalid:
			"Enter a GPIO number (for example 47), “none”, or leave the field empty.",
	},
	configWritingConfiguration: {
		title: "Writing configuration",
		description:
			"Your settings are being sent to the microcontroller over USB—please keep the cable connected until this finishes.",
	},
	finishShowingNextSteps: {
		title: "Success",
		body: "All set. You can now use your device.",
		anotherDevice:
			"Setting up another device? You can start a new installation whenever you are ready.",
		flashAnotherDevice: "Flash another device",
	},
	finishShowingError: {
		title: "Critical error",
		usbTitle: "USB connection failed",
		usbDescription:
			"No controller was selected. Connect your controller with a USB cable, make sure it is powered on, and try again.",
		restart: "Restart",
	},
	stateErrors: {
		unsupportedBrowser: "Unsupported browser",
		unknownConfigVersion:
			"Unknown config version: {{configVersion}}, there is no loader implemented",
		migrateFailed:
			"Failed to migrate from {{fromVersion}} to {{toVersion}} (to get to {{desiredVersion}}), could not find handler for config format for v{{toVersion}}",
	},
	configFileErrors: {
		invalidJson: "Invalid JSON format",
		missingOrInvalidField: "Missing or invalid {{field}}",
		appEuiLength: "appEUI must be 16 hex digits",
		devEuiLength: "devEUI must be 16 hex digits",
		appKeyLength: "appKey must be 32 hex digits",
		configVersionMustBeNumber: "configVersion must be a number",
		unsupportedConfigVersion: "Unsupported config version: {{version}}",
	},
};
