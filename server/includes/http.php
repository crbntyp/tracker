<?php
// JSON in, JSON out. Same origin only, so there are no CORS headers on purpose.

function jsonResponse($data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function jsonError(string $message, int $status): never
{
    jsonResponse(['error' => $message], $status);
}

function jsonBody(): array
{
    $raw = file_get_contents('php://input', false, null, 0, 300000);
    $data = json_decode((string) $raw, true);
    if (!is_array($data)) {
        jsonError('The request was not valid JSON', 400);
    }
    return $data;
}

/** Runs an endpoint. Details go to the log, never to the browser. */
function handle(callable $endpoint): void
{
    try {
        $endpoint();
    } catch (InvalidArgumentException $e) {
        jsonError($e->getMessage(), 422);
    } catch (Throwable $e) {
        error_log('trckr: ' . $e->getMessage() . ' at ' . $e->getFile() . ':' . $e->getLine());
        jsonError('Something went wrong on the server', 500);
    }
}
