<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // Store plain-text notes within their workspace.
    public function up(): void
    {
        Schema::create('notes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('workspace_id')->constrained()->restrictOnDelete();
            $table->text('title');
            $table->text('body');
            $table->timestamps();
            $table->index('workspace_id');
        });
    }

    // Remove the notes table on rollback.
    public function down(): void
    {
        Schema::dropIfExists('notes');
    }
};
