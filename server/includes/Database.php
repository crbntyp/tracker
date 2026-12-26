<?php

class Database
{
    private const ENTRY_FIELDS = ['weight', 'meals', 'diary', 'gym', 'supplements', 'steps'];
    private PDO $pdo;

    public function __construct()
    {
        $this->pdo = new PDO(
            'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4',
            DB_USER,
            DB_PASSWORD,
            [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]
        );
    }

    private function run(string $sql, array $params = []): PDOStatement
    {
        $statement = $this->pdo->prepare($sql);
        $statement->execute($params);
        return $statement;
    }

    // Users

    public function userById(int $id): ?array
    {
        return $this->run('SELECT * FROM users WHERE id = ?', [$id])->fetch() ?: null;
    }

    /** Finds or creates the user, and keeps their Google name and photo fresh. */
    public function upsertGoogleUser(string $googleId, string $email, string $name, string $picture): int
    {
        $this->run(
            'INSERT INTO users (google_id, email, name, picture) VALUES (?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE email = VALUES(email), name = VALUES(name), picture = VALUES(picture)',
            [$googleId, $email, $name, $picture]
        );
        return (int) $this->run('SELECT id FROM users WHERE google_id = ?', [$googleId])->fetchColumn();
    }

    /** Merges into the saved settings, so unknown keys survive. */
    public function saveSettings(int $userId, array $changes): array
    {
        $settings = array_merge($this->settings($userId), $changes);
        $this->run('UPDATE users SET settings = ? WHERE id = ?', [json_encode($settings), $userId]);
        return $settings;
    }

    public function settings(int $userId): array
    {
        $json = $this->run('SELECT settings FROM users WHERE id = ?', [$userId])->fetchColumn();
        return array_merge(['weightUnit' => 'kg'], json_decode($json ?: '{}', true) ?: []);
    }

    // Entries

    public function entries(int $userId): array
    {
        $rows = $this->run(
            'SELECT date, weight, meals, diary, gym, supplements, steps
             FROM entries WHERE user_id = ? ORDER BY date',
            [$userId]
        )->fetchAll();
        return array_map([$this, 'shape'], $rows);
    }

    /**
     * Writes only the fields given. A null clears that field; a field that is
     * not in $changes is left alone, so two devices can't undo each other.
     */
    public function patchEntry(int $userId, string $date, array $changes): array
    {
        $columns = array_values(array_intersect(self::ENTRY_FIELDS, array_keys($changes)));
        if (!$columns) {
            throw new InvalidArgumentException('Nothing to save');
        }
        $values = array_map(fn ($c) => is_array($changes[$c]) ? json_encode($changes[$c]) : $changes[$c], $columns);
        // $columns only ever holds names from ENTRY_FIELDS, so this is safe to build.
        $this->run(
            'INSERT INTO entries (user_id, date, ' . implode(', ', $columns) . ')
             VALUES (?, ?' . str_repeat(', ?', count($columns)) . ')
             ON DUPLICATE KEY UPDATE ' . implode(', ', array_map(fn ($c) => "$c = VALUES($c)", $columns)),
            [$userId, $date, ...$values]
        );
        return $this->shape($this->run(
            'SELECT date, weight, meals, diary, gym, supplements, steps FROM entries WHERE user_id = ? AND date = ?',
            [$userId, $date]
        )->fetch());
    }

    private function shape(array $row): array
    {
        return [
            'date' => $row['date'],
            'weight' => $row['weight'] ? json_decode($row['weight'], true) : null,
            'meals' => $row['meals'] ? json_decode($row['meals'], true) : null,
            'diary' => $row['diary'] ?? '',
            'gym' => (bool) $row['gym'],
            'supplements' => $row['supplements'] ?? '',
            'steps' => $row['steps'] === null ? null : (int) $row['steps'],
        ];
    }
}
