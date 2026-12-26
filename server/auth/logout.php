<?php
require_once __DIR__ . '/../includes/app.php';

signOut();
header('Location: ' . BASE_URL . '/');
