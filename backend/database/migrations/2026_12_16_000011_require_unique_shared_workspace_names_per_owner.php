<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement("CREATE UNIQUE INDEX workspaces_shared_name_per_owner ON workspaces (owner_id, lower(name)) WHERE type = 'shared'");
    }

    public function down(): void
    {
        DB::statement('DROP INDEX workspaces_shared_name_per_owner');
    }
};
