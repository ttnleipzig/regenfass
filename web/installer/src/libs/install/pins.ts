export type PinCapability = "input" | "output" | "analog";

export type PinSetting = {
	key: string;
	capability: PinCapability;
	defaultPin: number | null;
	value: string;
};

const CAPABILITIES: readonly PinCapability[] = ["input", "output", "analog"];

const isPinCapability = (value: string): value is PinCapability =>
	(CAPABILITIES as readonly string[]).includes(value);

export const parsePinsDescription = (
	raw: string,
): Omit<PinSetting, "value">[] =>
	raw
		.split(",")
		.map((entry) => entry.trim())
		.filter((entry) => entry.length > 0)
		.flatMap((entry) => {
			const [key, capability, defaultPin] = entry.split(":");
			if (!key || capability === undefined || !isPinCapability(capability))
				return [];
			const parsedDefault = /^\d+$/.test(defaultPin ?? "")
				? Number(defaultPin)
				: null;
			return [{ key, capability, defaultPin: parsedDefault }];
		});

export const PIN_DISABLED = "none";

export const isValidPinValue = (value: string): boolean =>
	value === "" || value === PIN_DISABLED || /^\d{1,2}$/.test(value);

export const normalizePinValue = (value: string): string =>
	value.trim().toLowerCase();
