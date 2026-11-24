import { readFileSync } from 'node:fs';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react-swc';

/**
 * Writes dist/.htaccess (the web server rules for Hostinger) from
 * deploy/htaccess, with the Supabase project this build talks to filled into
 * its security policy.
 */
const htaccess = (supabaseUrl: string | undefined): Plugin => ({
    name: 'plateforme-carbone-htaccess',
    apply: 'build',
    generateBundle() {
        if (!supabaseUrl) throw new Error('VITE_SUPABASE_URL is not set (copy .env.example to .env.local)');
        const { origin, host } = new URL(supabaseUrl);
        const source = readFileSync(new URL('./deploy/htaccess', import.meta.url), 'utf8')
            .replaceAll('%SUPABASE_ORIGIN%', origin)
            .replaceAll('%SUPABASE_HOST%', host);
        this.emitFile({ type: 'asset', fileName: '.htaccess', source });
    },
});

export default defineConfig(({ mode }) => ({
    plugins: [react(), htaccess(loadEnv(mode, process.cwd(), 'VITE_').VITE_SUPABASE_URL)],
    server: { port: 5180 },
}));
