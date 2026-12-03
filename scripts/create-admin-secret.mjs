import {makeAdminSecret,digest} from '../src/lib/admin-store.mjs';
const secret=makeAdminSecret();
console.log('Admin login secret (save privately, shown once):\n'+secret+'\n\nOCS_ADMIN_SECRET_SHA256 (server environment variable):\n'+digest(secret));
