<?php
// Everything the browser sends is checked here before it reaches the database.

const MEALS = ['breakfast', 'lunch', 'dinner', 'snacks'];
const FOOD_TEXT = ['name', 'brand', 'barcode', 'image', 'timestamp'];
const FOOD_NUMBERS = [
    'portionSize', 'baseCal', 'baseProtein', 'baseCarbs', 'baseFat', 'baseSugar',
    'calories', 'protein', 'carbs', 'fat', 'sugar',
];

function validDate($value): string
{
    if (!is_string($value) || !preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $value, $m) || !checkdate((int) $m[2], (int) $m[3], (int) $m[1])) {
        throw new InvalidArgumentException('That is not a valid date');
    }
    return $value;
}

function numberBetween($value, float $min, float $max, string $message): float
{
    if (!is_int($value) && !is_float($value) || $value < $min || $value > $max) {
        throw new InvalidArgumentException($message);
    }
    return (float) $value;
}

function shortText($value, int $max, string $message): string
{
    if (!is_string($value) || mb_strlen($value) > $max) {
        throw new InvalidArgumentException($message);
    }
    return $value;
}

/** Returns the clean version of only the fields that were sent. */
function validEntryChanges(array $input): array
{
    $clean = [];
    foreach ($input as $field => $value) {
        switch ($field) {
            case 'weight':
                $clean[$field] = $value === null ? null : validWeight($value);
                break;
            case 'steps':
                $clean[$field] = $value === null ? null
                    : (int) numberBetween($value, 0, 200000, 'Steps must be between 0 and 200,000');
                break;
            case 'gym':
                $clean[$field] = $value ? 1 : 0;
                break;
            case 'supplements':
                $clean[$field] = shortText($value ?? '', 1000, 'Supplements can be up to 1,000 characters');
                break;
            case 'diary':
                $clean[$field] = shortText($value ?? '', 20000, 'A diary entry can be up to 20,000 characters');
                break;
            case 'meals':
                $clean[$field] = $value === null ? null : validMeals($value);
                break;
        }
    }
    return $clean;
}

function validWeight($value): array
{
    if (!is_array($value) || ($value['unit'] ?? null) !== 'kg') {
        throw new InvalidArgumentException('Weight must be sent in kilograms');
    }
    $time = $value['time'] ?? null;
    return [
        'value' => round(numberBetween($value['value'] ?? null, 20, 400, 'Weight must be between 20 and 400 kg'), 2),
        'unit' => 'kg',
        'time' => is_string($time) && preg_match('/^\d{2}:\d{2}$/', $time) ? $time : null,
        'timestamp' => (int) (microtime(true) * 1000),
    ];
}

function validMeals($value): array
{
    if (!is_array($value)) {
        throw new InvalidArgumentException('That food entry is not valid');
    }
    $clean = [];
    foreach (MEALS as $meal) {
        $items = $value[$meal] ?? [];
        if (!is_array($items) || count($items) > 60) {
            throw new InvalidArgumentException('That is too many foods for one meal');
        }
        $clean[$meal] = array_map('validFood', array_values($items));
    }
    return $clean;
}

function validFood($item): array
{
    if (!is_array($item)) {
        throw new InvalidArgumentException('That food entry is not valid');
    }
    $food = [];
    foreach (FOOD_TEXT as $key) {
        $food[$key] = shortText($item[$key] ?? '', 500, 'That food name is too long');
    }
    foreach (FOOD_NUMBERS as $key) {
        $food[$key] = round(numberBetween($item[$key] ?? 0, 0, 100000, 'Food amounts must be between 0 and 100,000'), 2);
    }
    return $food;
}
