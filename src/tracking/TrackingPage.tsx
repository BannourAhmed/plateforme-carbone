import { useState } from 'react';
import {
    Box,
    Button,
    Card,
    CircularProgress,
    LinearProgress,
    MenuItem,
    Stack,
    Tab,
    Tabs,
    TextField,
    ToggleButton,
    ToggleButtonGroup,
    Typography,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import TableChartOutlinedIcon from '@mui/icons-material/TableChartOutlined';
import ViewAgendaOutlinedIcon from '@mui/icons-material/ViewAgendaOutlined';
import { Title, useLocaleState, useNotify, useStore, useTranslate } from 'react-admin';
import { usePracticeCatalogue } from '../practices/usePracticeCatalogue';
import { tokens } from '../theme';
import { ALL_PROJECTS, useTracking } from './data';
import { OrganizedView } from './OrganizedView';
import { SheetView } from './SheetView';

type TrackingView = 'organized' | 'sheet';

/**
 * The workbook's "Tableau de bord" and "Pratiques de réduction" sheets, live
 * over every farm the user may see, for one project or all: organized by
 * farm by default, or as the wide sheet; exported as the workbook itself.
 */
export const TrackingPage = () => {
    const translate = useTranslate();
    const notify = useNotify();
    const [locale] = useLocaleState();
    const [tab, setTab] = useState<'dashboard' | 'practices'>('dashboard');
    const [view, setView] = useStore<TrackingView>('tracking.view', 'organized');
    const [projectId, setProjectId] = useState('');
    const [exporting, setExporting] = useState(false);
    const tracking = useTracking(projectId);
    const { practices: catalogue } = usePracticeCatalogue();

    const exportWorkbook = async () => {
        setExporting(true);
        try {
            const { buildProgramWorkbook } = await import('./workbook');
            const { blob, fileName } = await buildProgramWorkbook({ tracking, catalogue, translate, locale, active: tab });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = fileName;
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 10_000);
        } catch (error) {
            console.error(error);
            notify('app.tracking.export_failed', { type: 'error' });
        } finally {
            setExporting(false);
        }
    };

    return (
        <Box sx={{ pt: 1 }}>
            <Title title="app.menu.tracking" />
            <Stack direction={{ xs: 'column', md: 'row' }} gap={2} alignItems={{ md: 'flex-end' }} sx={{ mb: 2 }}>
                <Box sx={{ flex: 1 }}>
                    <Typography variant="h5" component="h1">
                        {translate('app.tracking.title')}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        {translate('app.tracking.subtitle')}
                    </Typography>
                </Box>
                <TextField
                    select
                    size="small"
                    fullWidth={false}
                    label={translate('app.tracking.project')}
                    value={tracking.selectedId}
                    onChange={(event) => setProjectId(event.target.value)}
                    sx={{ width: { xs: '100%', md: 340 }, m: 0 }}
                >
                    {tracking.projects.map((entry) => (
                        <MenuItem key={entry.id} value={String(entry.id)}>
                            {entry.code ? `${entry.code} · ${entry.name}` : entry.name}
                        </MenuItem>
                    ))}
                    <MenuItem value={ALL_PROJECTS}>{translate('app.tracking.all_projects')}</MenuItem>
                </TextField>
                <Button
                    variant="outlined"
                    startIcon={exporting ? <CircularProgress size={16} color="inherit" /> : <DownloadIcon />}
                    disabled={exporting || tracking.isPending}
                    title={translate('app.tracking.export_hint')}
                    sx={{ whiteSpace: 'nowrap', flexShrink: 0 }}
                    onClick={exportWorkbook}
                >
                    {translate('app.tracking.export')}
                </Button>
            </Stack>
            <Card>
                <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap" sx={{ px: 2, borderBottom: `1px solid ${tokens.divider}` }}>
                    <Tabs value={tab} onChange={(_event, value) => setTab(value)} sx={{ flex: 1, minWidth: 0 }}>
                        <Tab value="dashboard" label={translate('app.tracking.tab_dashboard')} />
                        <Tab value="practices" label={translate('app.tracking.tab_practices')} />
                    </Tabs>
                    <ToggleButtonGroup
                        exclusive
                        size="small"
                        value={view}
                        onChange={(_event, value: TrackingView | null) => value && setView(value)}
                        aria-label={translate('app.tracking.view')}
                        sx={{ py: 1 }}
                    >
                        <ToggleButton value="organized" sx={{ gap: 0.75, px: 1.5 }}>
                            <ViewAgendaOutlinedIcon fontSize="small" />
                            {translate('app.tracking.view_organized')}
                        </ToggleButton>
                        <ToggleButton value="sheet" sx={{ gap: 0.75, px: 1.5 }}>
                            <TableChartOutlinedIcon fontSize="small" />
                            {translate('app.tracking.view_sheet')}
                        </ToggleButton>
                    </ToggleButtonGroup>
                </Stack>
                {tracking.isPending ? (
                    <LinearProgress sx={{ m: 2 }} />
                ) : (
                    <Box sx={{ p: { xs: 1, md: 2 }, bgcolor: view === 'organized' ? tokens.surface : undefined }}>
                        {view === 'sheet' ? <SheetView tab={tab} tracking={tracking} /> : <OrganizedView tab={tab} tracking={tracking} />}
                    </Box>
                )}
            </Card>
        </Box>
    );
};
