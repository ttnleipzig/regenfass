#include "configured-pin.h"

#include <Arduino.h>
#include <driver/gpio.h>

namespace Configuration
{
    ConfiguredPin *ConfiguredPin::_first = nullptr;

    ConfiguredPin::ConfiguredPin(const char *key, std::string Config::*field, PinCapability capability, int default_pin)
        : _key(key), _field(field), _capability(capability), _default_pin(default_pin), _next(_first)
    {
        _first = this;
    }

    bool ConfiguredPin::update()
    {
        const auto &value = Configurator::getConfig().*_field;
        if (_applied_once && value == _applied_value)
            return false;

        const int previous = _pin;
        _applied_once = true;
        _applied_value = value;
        _pin = parse(value);
        return _pin != previous;
    }

    std::string ConfiguredPin::describeAll()
    {
        std::string out;
        for (auto *p = _first; p != nullptr; p = p->_next)
        {
            if (!out.empty())
                out += ',';
            out += p->_key;
            switch (p->_capability)
            {
            case PinCapability::Input:
                out += ":input:";
                break;
            case PinCapability::Output:
                out += ":output:";
                break;
            case PinCapability::Analog:
                out += ":analog:";
                break;
            }
            if (p->_default_pin != NONE)
                out += std::to_string(p->_default_pin);
        }
        return out;
    }

    int ConfiguredPin::parse(const std::string &value) const
    {
        if (value == "none")
            return NONE;

        if (value.empty())
        {
            if (_default_pin != NONE && !supports(_default_pin))
                return NONE;
            return _default_pin;
        }

        char *end = nullptr;
        const long pin = strtol(value.c_str(), &end, 10);
        if (end == value.c_str() || *end != '\0')
        {
            log_w("%s: '%s' is not a valid GPIO", _key, value.c_str());
            return NONE;
        }

        if (!supports(pin))
            return NONE;

        return static_cast<int>(pin);
    }

    bool ConfiguredPin::supports(long pin) const
    {
        if (!GPIO_IS_VALID_GPIO(pin))
        {
            log_w("%s: GPIO %ld does not exist on this chip", _key, pin);
            return false;
        }

        switch (_capability)
        {
        case PinCapability::Input:
            return true;
        case PinCapability::Output:
            if (!GPIO_IS_VALID_OUTPUT_GPIO(pin))
            {
                log_w("%s: GPIO %ld cannot be used as an output", _key, pin);
                return false;
            }
            return true;
        case PinCapability::Analog:
            if (digitalPinToAnalogChannel(pin) < 0)
            {
                log_w("%s: GPIO %ld has no ADC on this chip", _key, pin);
                return false;
            }
            return true;
        }

        return false;
    }
}
