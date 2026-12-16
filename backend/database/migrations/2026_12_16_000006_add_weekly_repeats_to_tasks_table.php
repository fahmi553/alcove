<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->enum('repeat_mode', ['weekly_fixed', 'weekly_after_completion'])->nullable();
            $table->foreignId('repeat_from_task_id')->nullable()->unique()->constrained('tasks')->nullOnDelete();
            $table->boolean('repeat_touched')->default(false);
        });
    }

    public function down(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->dropForeign(['repeat_from_task_id']);
            $table->dropUnique(['repeat_from_task_id']);
            $table->dropColumn(['repeat_mode', 'repeat_from_task_id', 'repeat_touched']);
        });
    }
};
