<?php
header('Content-Type: application/json');

$jsonFile = 'users.json';

// Helper to read data
function readData() {
    global $jsonFile;
    if (!file_exists($jsonFile)) {
        file_put_contents($jsonFile, json_encode(['users' => []]));
    }
    return json_decode(file_get_contents($jsonFile), true);
}

// Helper to save data
function saveData($data) {
    global $jsonFile;
    file_put_contents($jsonFile, json_encode($data, JSON_PRETTY_PRINT));
}

$input = json_decode(file_get_contents('php://input'), true);
$action = $input['action'] ?? '';

if ($action === 'login') {
    $username = $input['username'] ?? '';
    if (!$username) {
        echo json_encode(['status' => 'error', 'message' => 'Username required']);
        exit;
    }

    $data = readData();
    $found = false;
    foreach ($data['users'] as $user) {
        if ($user['username'] === $username) {
            echo json_encode([
                'status' => 'success',
                'score' => $user['score'],
                'visited_secs' => $user['visited_secs'],
                'completed_secs' => $user['completed_secs'],
                'ach_unlocked' => $user['ach_unlocked']
            ]);
            $found = true;
            break;
        }
    }

    if (!$found) {
        $newUser = [
            'username' => $username,
            'score' => 0,
            'visited_secs' => [],
            'completed_secs' => [],
            'ach_unlocked' => []
        ];
        $data['users'][] = $newUser;
        saveData($data);
        echo json_encode(['status' => 'success', 'score' => 0]);
    }
} elseif ($action === 'save_score') {
    $username = $input['username'] ?? '';
    if (!$username) {
        echo json_encode(['status' => 'error', 'message' => 'Username required']);
        exit;
    }

    $data = readData();
    foreach ($data['users'] as &$user) {
        if ($user['username'] === $username) {
            $user['score'] = $input['score'];
            $user['visited_secs'] = $input['visited_secs'];
            $user['completed_secs'] = $input['completed_secs'];
            $user['ach_unlocked'] = $input['ach_unlocked'];
            break;
        }
    }
    saveData($data);
    echo json_encode(['status' => 'success']);
} else {
    echo json_encode(['status' => 'error', 'message' => 'Invalid action']);
}
?>
