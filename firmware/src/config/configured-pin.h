#pragma once

#include <string>

#include "config.h"

namespace Configuration
{
    enum class PinCapability
    {
        Input,
        Output,
        Analog,
    };

    class ConfiguredPin
    {
    public:
        static constexpr int NONE = -1;

        ConfiguredPin(const char *key, std::string Config::*field, PinCapability capability, int default_pin = NONE);

        bool update();

        int pin() const { return _pin; }
        bool valid() const { return _pin != NONE; }

        static std::string describeAll();

    private:
        int parse(const std::string &value) const;
        bool supports(long pin) const;

        const char *_key;
        std::string Config::*_field;
        PinCapability _capability;
        int _default_pin;

        int _pin = NONE;
        std::string _applied_value;
        bool _applied_once = false;

        ConfiguredPin *_next;
        static ConfiguredPin *_first;
    };
}
