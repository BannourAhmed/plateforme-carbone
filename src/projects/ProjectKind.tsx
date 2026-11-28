import type { ReactNode } from 'react';
import { Box, Typography, type SxProps, type Theme } from '@mui/material';
import { useInput, useTranslate } from 'react-admin';
import { useCompact } from '../compact/useCompact';
import { PROJECT_KINDS, PROJECT_KIND_LOOK, type ProjectKind } from '../domain';
import { OptionTile } from '../orgLists/OptionTiles';
import { OptionBadge, OptionChip, type OrgOptionView } from '../orgLists/orgLists';

// A project's kind (projects.kind): run with partners, or a démarche
// volontaire, an independent farm asking for the service itself. Shown with
// the organization lists' tiles and chips, under fixed names.

/** A project's kind; a project read without one (before the column existed) has partners. */
export const kindOf = (project: { kind?: unknown } | null | undefined): ProjectKind => (project?.kind === 'voluntary' ? 'voluntary' : 'partnership');

/** A kind as the tiles and chips show it: its name, what it means, its emoji and colour. */
export const useProjectKindView = () => {
    const translate = useTranslate();
    return (kind: ProjectKind): OrgOptionView => ({
        code: kind,
        name: translate(`app.project_kind.${kind}`),
        description: translate(`app.project_kind_hint.${kind}`),
        ...PROJECT_KIND_LOOK[kind],
        active: true,
        system: true,
    });
};

/** The kind as a chip of its colour; what it means on hover. */
export const ProjectKindChip = ({ kind, size, sx }: { kind: ProjectKind; size?: 'small' | 'medium'; sx?: SxProps<Theme> }) => {
    const view = useProjectKindView();
    return <OptionChip type={view(kind)} size={size} sx={sx} />;
};

/** "🌱 Démarche volontaire" and "Sans partenaire", where a project's partners would be. */
export const VoluntaryMark = ({ size = 28 }: { size?: number }) => {
    const translate = useTranslate();
    const view = useProjectKindView()('voluntary');
    return (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
            <OptionBadge type={view} size={size} />
            <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.3 }} noWrap>
                    {view.name}
                </Typography>
                <Typography variant="caption" color="text.secondary" component="p" noWrap>
                    {translate('app.projects.no_partner')}
                </Typography>
            </Box>
        </Box>
    );
};

/** The kind in a form: two tiles, one of them picked (with partners, unless the record says otherwise). */
export const ProjectKindInput = ({ source = 'kind', children }: { source?: string; /** Under the tiles: what the choice changes. */ children?: ReactNode }) => {
    const translate = useTranslate();
    const compact = useCompact();
    const view = useProjectKindView();
    const { field } = useInput({ source, defaultValue: 'partnership' });
    const value = kindOf({ kind: field.value });
    const label = translate('resources.projects.fields.kind');
    return (
        <Box className={`ra-input ra-input-${source}`} data-label={label} role="radiogroup" aria-label={label} sx={{ mb: 2 }}>
            <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.secondary', mb: 1 }}>
                {label}
            </Typography>
            <Box sx={{ display: 'grid', gap: 1, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
                {PROJECT_KINDS.map((kind) => (
                    <OptionTile
                        key={kind}
                        type={view(kind)}
                        on={value === kind}
                        compact={compact}
                        single
                        onToggle={() => {
                            if (kind === value) return;
                            field.onChange(kind);
                            field.onBlur();
                        }}
                    />
                ))}
            </Box>
            {children}
        </Box>
    );
};
