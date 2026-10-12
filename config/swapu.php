<?php

return [
    // อนุญาตเฉพาะอีเมลนักศึกษา มจพ. s + เลข 13 หลัก ลงท้าย @kmutnb.ac.th หรือ @email.kmutnb.ac.th
    'student_email_pattern' => '/^s\d{13}@(email\.)?kmutnb\.ac\.th$/',
];
