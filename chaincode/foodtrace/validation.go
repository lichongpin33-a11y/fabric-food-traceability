package main

import (
	"encoding/hex"
	"fmt"
	"regexp"
	"strings"
	"time"
)

var (
	idPattern    = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$`)
	tokenPattern = regexp.MustCompile(`^[A-Za-z0-9_-]{16,128}$`)
)

func validateID(field, value string) error {
	if !idPattern.MatchString(value) {
		return fmt.Errorf(
			"%s must be 3-64 characters using letters, digits, '_' or '-'",
			field,
		)
	}
	return nil
}

func validateText(field, value string, minLength, maxLength int) error {
	length := len([]rune(strings.TrimSpace(value)))
	if length < minLength || length > maxLength {
		return fmt.Errorf("%s must contain %d-%d characters", field, minLength, maxLength)
	}
	return nil
}

func validateTraceToken(token string) error {
	if !tokenPattern.MatchString(token) {
		return fmt.Errorf(
			"trace token must be 16-128 letters, digits, '_' or '-'",
		)
	}
	return nil
}

func validateEvidenceHash(field, value string, required bool) error {
	if value == "" {
		if required {
			return fmt.Errorf("%s is required", field)
		}
		return nil
	}
	if len(value) != 64 {
		return fmt.Errorf("%s must be a 64-character SHA-256 value", field)
	}
	if _, err := hex.DecodeString(value); err != nil {
		return fmt.Errorf("%s must contain hexadecimal characters", field)
	}
	return nil
}

func validateProductionDate(value string, recordedAt time.Time) error {
	date, err := time.Parse("2006-01-02", value)
	if err != nil {
		return fmt.Errorf("production date must use YYYY-MM-DD")
	}
	if date.After(recordedAt.Add(24 * time.Hour)) {
		return fmt.Errorf("production date cannot be in the future")
	}
	return nil
}

func normalizeOccurredAt(value string, recordedAt time.Time) (string, error) {
	if value == "" {
		return recordedAt.UTC().Format(time.RFC3339Nano), nil
	}
	occurredAt, err := time.Parse(time.RFC3339, value)
	if err != nil {
		return "", fmt.Errorf("occurredAt must use RFC3339")
	}
	occurredAt = occurredAt.UTC()
	if occurredAt.After(recordedAt.Add(5 * time.Minute)) {
		return "", fmt.Errorf("occurredAt cannot be more than five minutes in the future")
	}
	return occurredAt.Format(time.RFC3339Nano), nil
}

func validateTemperatureRange(minTemp, maxTemp float64) error {
	if minTemp < -30 || maxTemp > 50 || minTemp > maxTemp {
		return fmt.Errorf("temperature range must satisfy -30 <= min <= max <= 50")
	}
	return nil
}

func validateEnvironment(
	temperature float64,
	humidity float64,
	minSafe float64,
	maxSafe float64,
) error {
	if temperature < -30 || temperature > 50 {
		return fmt.Errorf("temperature must be between -30 and 50 Celsius")
	}
	if humidity < 0 || humidity > 100 {
		return fmt.Errorf("humidity must be between 0 and 100 percent")
	}
	if temperature < minSafe || temperature > maxSafe {
		return fmt.Errorf(
			"temperature %.2f is outside the safe range %.2f-%.2f Celsius",
			temperature,
			minSafe,
			maxSafe,
		)
	}
	return nil
}
