// Arriving from a "forgot password" e-mail (as in Corhexia Med's useMailLinkLanding).
//
// The link opens the app with the session in the address
// (`#access_token=…&type=recovery`, or an error such as `error_code=otp_expired`
// when it was spent, prefetched or too old). Supabase's client reads it, clears
// the address, then signs that session in: a password-only (aal1) one. On such a
// session react-admin's sign-in check fails, and react-admin then signs out: the
// session the reset needs would be gone. So the address is read here once, when
// the app starts (before the client clears it), the check waits for the reset
// page to be open, and the reset page alone uses that session.

import { useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { noteSignOut } from './session';

/** Added by the app to the link's address, so it is recognized even without its fragment. */
export const RESET_FLAG = 'reset';

const read = () => {
    if (typeof window === 'undefined') return { recovery: false, flagged: false, error: null as string | null };
    const url = new URL(window.location.href);
    const fragment = new URLSearchParams(url.hash.replace(/^#\/?/, ''));
    const flagged = url.searchParams.get(RESET_FLAG) === 'true';
    return {
        recovery: flagged || fragment.get('type') === 'recovery',
        flagged,
        error: fragment.get('error_code') || fragment.get('error'),
    };
};

export const MAIL_LINK = read();

let landed: () => void = () => undefined;
const landing = new Promise<void>((resolve) => {
    landed = resolve;
});
let pending = MAIL_LINK.recovery && !MAIL_LINK.error;
if (!pending) landed();

/** Resolves once a mail link (if the app was opened from one) has been taken to its page. */
export const waitForMailLink = () => landing;
export const mailLinkPending = () => pending;

const done = () => {
    pending = false;
    landed();
};

/** Sends a mail link to the reset page, or a spent one to the sign-in page with a word on why. */
export const useMailLinkLanding = () => {
    useEffect(() => {
        if (MAIL_LINK.flagged || MAIL_LINK.error) {
            // Drop the flag now: with it still in the address a reload would start over.
            const url = new URL(window.location.href);
            url.searchParams.delete(RESET_FLAG);
            window.history.replaceState(window.history.state, document.title, url.pathname + url.search + url.hash);
        }
        if (MAIL_LINK.error) {
            noteSignOut('link_expired');
            window.location.hash = '#/login';
            done();
            return;
        }
        if (!pending) return;

        // INITIAL_SESSION comes once the client has read the link: a session means it worked.
        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((event, session) => {
            if (!pending) return;
            if (session && (event === 'INITIAL_SESSION' || event === 'PASSWORD_RECOVERY')) {
                window.location.hash = '#/reset-password';
                done();
            } else if (!session && event === 'INITIAL_SESSION') {
                noteSignOut('link_expired');
                window.location.hash = '#/login';
                done();
            }
        });
        return () => subscription.unsubscribe();
    }, []);
};
