const { execSync } = require('child_process');

const command = process.env.ADMIN_BACKUP_COMMAND;

if (!command) {
  console.error('ADMIN_BACKUP_COMMAND no está configurado.');
  process.exit(1);
}

try {
  execSync(command, { stdio: 'inherit' });
} catch (error) {
  console.error('Falló el backup.', error instanceof Error ? error.message : error);
  process.exit(1);
}
