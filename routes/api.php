<?php

use App\Http\Controllers\Admin;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\ConversationController;
use App\Http\Controllers\MessageController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\ProductImageController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\RentalController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\ReviewController;
use App\Http\Controllers\UserProfileController;
use App\Http\Controllers\WishlistController;
use App\Http\Middleware\EnsureAdmin;
use App\Http\Middleware\EnsureNotSuspended;
use Illuminate\Support\Facades\Route;

Route::get('/ping', function () {
    return response()->json([
        'ok' => true,
        'app' => config('app.name'),
    ]);
});

Route::prefix('auth')->group(function () {
    Route::post('request-otp', [AuthController::class, 'requestOtp'])->middleware('throttle:5,1');
    Route::post('verify-otp', [AuthController::class, 'verifyOtp'])->middleware('throttle:10,1');
    Route::post('google', [AuthController::class, 'google'])->middleware('throttle:10,1');
    Route::post('admin-login', [AuthController::class, 'adminLogin'])->middleware('throttle:20,1');
});

Route::middleware(['auth:sanctum', EnsureNotSuspended::class])->group(function () {
    Route::get('me', [AuthController::class, 'me']);
    Route::patch('me', [ProfileController::class, 'update']);
    Route::get('my/summary', [ProfileController::class, 'summary']);
    Route::get('my/wishlist', [WishlistController::class, 'index']);
    Route::post('auth/logout', [AuthController::class, 'logout']);

    Route::get('categories', [CategoryController::class, 'index']);

    // เฉพาะแอดมิน (EnsureAdmin ตรวจที่เซิร์ฟเวอร์)
    Route::prefix('admin')->middleware([EnsureAdmin::class, 'throttle:120,1'])->group(function () {
        Route::get('stats', Admin\DashboardController::class);

        Route::get('users', [Admin\UserController::class, 'index']);
        Route::post('users/{user}/suspend', [Admin\UserController::class, 'suspend']);
        Route::post('users/{user}/unsuspend', [Admin\UserController::class, 'unsuspend']);

        Route::get('products', [Admin\ProductController::class, 'index']);
        Route::post('products/{id}/restore', [Admin\ProductController::class, 'restore'])->whereNumber('id');

        Route::get('conversations/{conversation}', [Admin\ConversationController::class, 'show']);

        Route::get('reports', [Admin\ReportController::class, 'index']);
        Route::post('reports/{report}/resolve', [Admin\ReportController::class, 'resolve']);
        Route::post('reports/{report}/dismiss', [Admin\ReportController::class, 'dismiss']);
        Route::delete('reviews/{review}', [Admin\ReviewController::class, 'destroy']);

        Route::get('categories', [Admin\CategoryController::class, 'index']);
        Route::post('categories', [Admin\CategoryController::class, 'store']);
        Route::put('categories/{category}', [Admin\CategoryController::class, 'update']);
        Route::delete('categories/{category}', [Admin\CategoryController::class, 'destroy']);
    });

    Route::get('my/products', [ProductController::class, 'mine']);
    Route::get('products', [ProductController::class, 'index']);
    Route::get('products/{product}', [ProductController::class, 'show']);

    Route::get('products/{product}/availability', [RentalController::class, 'availability']);
    Route::get('my/rentals', [RentalController::class, 'mine']);
    Route::get('my/rental-requests', [RentalController::class, 'incoming']);
    Route::get('rentals/{rental}', [RentalController::class, 'show']);
    Route::get('conversations', [ConversationController::class, 'index']);
    Route::get('conversations/{conversation}', [ConversationController::class, 'show']);
    Route::get('conversations/{conversation}/messages', [MessageController::class, 'index']);
    Route::get('messages/{message}/file', [MessageController::class, 'file']);
    Route::get('users/{user}', [UserProfileController::class, 'show']);
    Route::get('users/{user}/reviews', [UserProfileController::class, 'reviews']);

    Route::middleware('throttle:60,1')->group(function () {
        Route::put('products/{product}/wishlist', [WishlistController::class, 'store']);
        Route::delete('products/{product}/wishlist', [WishlistController::class, 'destroy']);

        Route::post('products/{product}/conversations', [ConversationController::class, 'store']);
        Route::post('conversations/{conversation}/sell', [ConversationController::class, 'sell']);
        Route::post('conversations/{conversation}/messages', [MessageController::class, 'store'])->middleware('throttle:40,1');
        Route::post('messages/{message}/confirm', [MessageController::class, 'confirm']);
        Route::post('products/{product}/review', [ReviewController::class, 'storeForProduct']);
        Route::post('rentals/{rental}/review', [ReviewController::class, 'store']);
        Route::post('reports', [ReportController::class, 'store']);
        Route::post('products/{product}/rentals/quote', [RentalController::class, 'quote']);
        Route::post('products/{product}/rentals', [RentalController::class, 'store']);
        Route::post('rentals/{rental}/{action}', [RentalController::class, 'act'])
            ->whereIn('action', ['approve', 'reject', 'cancel', 'pickup', 'return']);

        Route::post('products', [ProductController::class, 'store']);
        Route::match(['put', 'patch'], 'products/{product}', [ProductController::class, 'update']);
        Route::delete('products/{product}', [ProductController::class, 'destroy']);

        Route::post('products/{product}/images', [ProductImageController::class, 'store']);
        Route::delete('products/{product}/images/{image}', [ProductImageController::class, 'destroy'])
            ->scopeBindings();
    });
});