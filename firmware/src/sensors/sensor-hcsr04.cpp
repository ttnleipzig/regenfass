#include <Arduino.h>

#if FEATURE_SENSOR_HCSR04

#include <math.h>
#include <optional>

// Library for HCSR04 sensor
#include <HCSR04.h>

#include "../config/configured-pin.h"

#ifndef HCSR04_TRIGGER_PIN_DEFAULT
#define HCSR04_TRIGGER_PIN_DEFAULT Configuration::ConfiguredPin::NONE
#endif

#ifndef HCSR04_ECHO_PIN_DEFAULT
#define HCSR04_ECHO_PIN_DEFAULT Configuration::ConfiguredPin::NONE
#endif

namespace Sensor
{
    namespace HCSR04
    {
        namespace
        {
            Configuration::ConfiguredPin trigger_pin(
                "hcsr04TriggerPin",
                &Configuration::Config::hcsr04TriggerPin,
                Configuration::PinCapability::Output,
                HCSR04_TRIGGER_PIN_DEFAULT);
            Configuration::ConfiguredPin echo_pin(
                "hcsr04EchoPin",
                &Configuration::Config::hcsr04EchoPin,
                Configuration::PinCapability::Input,
                HCSR04_ECHO_PIN_DEFAULT);

            std::optional<UltraSonicDistanceSensor> distanceSensor;

            void applyConfiguredPins()
            {
                const bool trigger_changed = trigger_pin.update();
                const bool echo_changed = echo_pin.update();
                if (!trigger_changed && !echo_changed)
                    return;

                distanceSensor.reset();
                if (!trigger_pin.valid() || !echo_pin.valid())
                    return;

                log_i("HCSR04 on trigger GPIO %d, echo GPIO %d", trigger_pin.pin(), echo_pin.pin());
                distanceSensor.emplace(trigger_pin.pin(), echo_pin.pin(), SENSOR_MAX_DISTANCE);
            }
        } // namespace

        /**
         * @brief Do a measurement using the sensor and print the distance in centimeters.
         *
         * @return float
         */
        float measureDistanceCm()
        {
            applyConfiguredPins();
            if (!distanceSensor)
                return NAN;
            return distanceSensor->measureDistanceCm();
        }

        /* @deprecated */
        void setup()
        {
            log_i("Setup HCSR04 sensor");
            applyConfiguredPins();
        }

        void loop()
        {
            if (!distanceSensor)
                return;
            [[maybe_unused]] float distance = measureDistanceCm();
            // Output float mesurement to serial console with 2 decimal places
            log_v("HCSR04:\t%.2f cm", distance);
        }
    }
} // namespace Sensor

#endif
