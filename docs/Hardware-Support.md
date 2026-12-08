# Hardware support and feature status

Roadmap and support matrix for regenfass firmware. End users should prefer the [public docs site](https://docs.regenfass.eu); this page is for people working on the firmware or choosing hardware combinations.

Binary releases exist for many combinations of microcontroller, LoRaWAN module, display, and sensor.

## Features

### Connectivity

* [ ] LoRaWAN 1.0.2, OTAA
* [ ] Support for different microcontrollers
* [ ] Support for different LoRaWAN modules

### Display content

* [ ] Show the water level
* [ ] Show the battery level
* [ ] Show the signal strength

### Sensors

* [x] Measure the water level with different sensors
* [ ] Support for different sensors

### Button

* [ ] Short press: Send a message instantly
* [ ] Long press: Turn on/off the display
* [ ] Double press: Turn on/off the sleep mode
* [ ] Triple press: Reset the device

### Battery

* [ ] Support for different battery types
* [ ] Battery level indicator
* [ ] Low battery warning
* [ ] Sleep mode with wake up on button press
* [ ] Solar panel support

## Microcontrollers

| Microcontroller        | Status |
| ---------------------- | ------ |
| Heltec WiFi LoRa 32 V2 | ✅      |
| Heltec WiFi LoRa 32 V3 | ✅      |
| STM32                  | ⏳      |
| ESP32                  | ⏳      |

## LoRaWAN modules

| Module                 | Status |
| ---------------------- | ------ |
| Heltec WiFi LoRa 32 V2 | ✅      |
| Heltec WiFi LoRa 32 V3 | ✅      |
| Dragino LoRa Shield    | ⏳      |
| Dragino LoRa/GPS HAT   | ⏳      |

## Display modules

| Display | Status |
| ------- | ------ |
| SSD1306 | ✅      |
| SH1106  | ⏳      |

## Sensors

| Sensor  | Status |
| ------- | ------ |
| HC-SR04 | ✅      |
| VL53L0X | ✅      |
| VL53L1X | ⏳      |
| DS18B20 | ⏳      |

## Device configuration

Some settings cannot ship inside the binary releases because they belong to the device owner and may include sensitive data. Status of that work:

| Configuration | Status |
| ------------- | ------ |
| LoRa App Key  | ⏳      |
| LoRa App Eui  | ⏳      |
| LoRa Region   | ⏳      |
| LoRa Dev Eui  | ⏳      |

The web [installer](https://install.regenfass.eu) is the intended path for writing these values via Serial Configuration Protocol (SCP).

### Sensor pins

Sensor GPIOs are settings, not build flags, so one binary works with different wiring. Each board build only compiles in a default per pin (for example `-D HCSR04_TRIGGER_PIN_DEFAULT=48`).

| Value         | Meaning                                       |
| ------------- | --------------------------------------------- |
| empty         | Use the board default (off if there is none)  |
| a GPIO number | Use that pin, if the chip supports it         |
| `none`        | Turn the pin off, even if there is a default  |

`pins?` returns every pin in the current build as `key:capability:default`, separated by commas, for example `pins=hcsr04EchoPin:input:47,hcsr04TriggerPin:output:48`. The installer uses it to show a "Sensor pins" section. Older firmware answers with an error, and the installer then hides the section.

To give a sensor a configurable pin, add the key to `CONFIG_PROPERTIES` in `config.h` and declare a `Configuration::ConfiguredPin` for it in the sensor code.

## Related

* [Architecture](Architecture)
* [Local Development](Local-Development)
* [Project Structure](Project-Structure)
* Public sites: [regenfass.eu](https://regenfass.eu) · [docs.regenfass.eu](https://docs.regenfass.eu) · [install.regenfass.eu](https://install.regenfass.eu)
