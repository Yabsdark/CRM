const { execSync } = require('child_process');

const template = process.env.ADMIN_RESTORE_COMMAND;
const target = process.argv[2];

if (!template) {
  console.error('ADMIN_RESTORE_COMMAND no está configurado.');
  process.exit(1);
}

if (!target) {
  console.error('Debes indicar la referencia del backup a restaurar.');
  process.exit(1);
}

const safeTarget = String(target).replace(/[^a-zA-Z0-9._\-:/]/g, '');
const command = template.replace(/\{\{TARGET\}\}/g, safeTarget);

try {
  execSync(command, { stdio: 'inherit' });
} catch (error) {
  console.error('Falló el restore.', error instanceof Error ? error.message : error);
  process.exit(1);
}
