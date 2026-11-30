import { useQuery } from '@tanstack/react-query';
import { expectUnload } from '../common/unsaved';
import { supabase } from '../lib/supabase';
import { DOCUMENTS_BUCKET } from '../providers/dataProvider';

// Files are private: the browser gets short-lived signed links, never the bucket.

const DISPLAY_SECONDS = 60 * 60;

/** A signed link for showing a file (thumbnail, preview), cached a little less than it lives. */
export const useSignedUrl = (path: string | null | undefined) =>
    useQuery({
        queryKey: ['signed-url', path],
        queryFn: async () => {
            if (!path) throw new Error('no file');
            const { data, error } = await supabase.storage.from(DOCUMENTS_BUCKET).createSignedUrl(path, DISPLAY_SECONDS);
            if (error) throw error;
            return data.signedUrl;
        },
        enabled: Boolean(path),
        staleTime: (DISPLAY_SECONDS - 5 * 60) * 1000,
    });

/** Opens the file in a new tab, or downloads it under its original name. */
export const openFile = async (path: string, fileName: string, download: boolean) => {
    // Opened before the await so the browser treats it as a click, not a pop-up.
    const tab = download ? null : window.open('', '_blank');
    const { data, error } = await supabase.storage
        .from(DOCUMENTS_BUCKET)
        .createSignedUrl(path, 60, download ? { download: fileName } : undefined);
    if (error) {
        tab?.close();
        throw error;
    }
    if (tab) tab.location.href = data.signedUrl;
    else {
        // A download keeps the page: no "leave this site?" box over unsaved typing.
        expectUnload();
        window.location.assign(data.signedUrl);
    }
};
