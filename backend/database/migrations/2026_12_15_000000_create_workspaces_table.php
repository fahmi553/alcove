<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('workspaces', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->enum('type', ['personal', 'shared']);
            $table->foreignId('owner_id')->constrained('users')->restrictOnDelete();
            $table->timestamps();
        });

        // Shared workspaces do not count toward the personal workspace limit.
        DB::statement("CREATE UNIQUE INDEX workspaces_one_personal_per_owner ON workspaces (owner_id) WHERE type = 'personal'");
    }

    public function down(): void
    {
        Schema::dropIfExists('workspaces');
    }
};
