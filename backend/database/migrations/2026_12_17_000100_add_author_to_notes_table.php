<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('notes', function (Blueprint $table) {
            // Keep workspace notes when the author no longer has an account.
            $table->foreignId('author_id')->nullable()->constrained('users')->nullOnDelete();
            $table->boolean('moderated_in_trash')->default(false);
        });
    }

    public function down(): void
    {
        Schema::table('notes', function (Blueprint $table) {
            $table->dropConstrainedForeignId('author_id');
            $table->dropColumn('moderated_in_trash');
        });
    }
};
