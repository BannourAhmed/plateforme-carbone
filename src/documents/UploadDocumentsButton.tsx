import { useRef, useState, type DragEvent, type ReactNode } from 'react';
import {
    Alert,
    Box,
    Button,
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    IconButton,
    MenuItem,
    Stack,
    Switch,
    TextField,
    Tooltip,
    Typography,
} from '@mui/material';
import FolderOpenRoundedIcon from '@mui/icons-material/FolderOpenRounded';
import PhotoCameraRoundedIcon from '@mui/icons-material/PhotoCameraRounded';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import { useCanAccess, useGetList, useLocaleState, useNotify, useRefresh, useTranslate } from 'react-admin';
import { YearPicker } from '../common/YearInput';
import { useCompact } from '../compact/useCompact';
import { ImageNormalizeError } from '../lib/images';
import { formatBytes, formatDateTime } from '../lib/format';
import { useShareTargets } from '../sharing/DocumentSharingCard';
import { useSharingDefault } from '../sharing/SharingDefault';
import { tint, tokens } from '../theme';
import { YEARLY_CATEGORIES } from './fields';
import { UploadError, fileDate, looksLikeImage, titleFromFileName, uploadDocument, type UploadStep } from './upload';
import { useOrgList } from '../orgLists/orgLists';

const ACCEPT = 'image/*,.heic,.heif,application/pdf,.pdf,.xls,.xlsx,.csv,.ods,.doc,.docx,.odt,.txt';

/** The phone's two big ways in: the camera, the files. */
const bigButtonSx = { flex: 1, minWidth: 0, flexDirection: 'column', gap: 0.5, py: 1.75, borderRadius: '14px', fontSize: 14, '& .MuiButton-startIcon': { m: 0, '& svg': { fontSize: 26 } } } as const;

const STEP_COLORS: Record<UploadStep, 'default' | 'info' | 'success' | 'error'> = {
    waiting: 'default',
    preparing: 'info',
    uploading: 'info',
    saving: 'info',
    done: 'success',
    failed: 'error',
};

type Props = {
    producerId: string;
    organizationId: string;
    /** Set on a farm's page: documents are filed under that farm. */
    farmId?: string;
    /** Set on a practice: documents are tied to that practice (and its farm). */
    farmPracticeId?: string;
    /** The follow-up year the documents are about (a row's proof or GHG report). */
    year?: number;
    /** Called once every file was saved, with the year they were filed under (e.g. to mark that year's proof as received). */
    onUploaded?: (year: number | null) => void;
    /** Replaces the button's icon (e.g. a paper clip in a table row). */
    icon?: ReactNode;
    /** Only the icon, the label in its tooltip: for a compact table cell. */
    iconOnly?: boolean;
    /** i18n key of the button. */
    label?: string;
    initialCategory?: string;
    accept?: string;
    variant?: 'contained' | 'outlined' | 'text';
    size?: 'small' | 'medium';
};

export const UploadDocumentsButton = ({
    producerId,
    organizationId,
    farmId,
    farmPracticeId,
    year,
    onUploaded,
    icon,
    iconOnly = false,
    label = 'app.documents.add',
    initialCategory = 'other',
    accept = ACCEPT,
    variant = 'contained',
    size = 'medium',
}: Props) => {
    const translate = useTranslate();
    const notify = useNotify();
    const refresh = useRefresh();
    const [locale] = useLocaleState();
    const { canAccess } = useCanAccess({ resource: 'documents', action: 'create' });
    const inputRef = useRef<HTMLInputElement>(null);
    const cameraRef = useRef<HTMLInputElement>(null);
    const phone = useCompact();
    const acceptsImages = accept.includes('image/');

    const [open, setOpen] = useState(false);
    const [files, setFiles] = useState<File[]>([]);
    const [steps, setSteps] = useState<UploadStep[]>([]);
    const [errors, setErrors] = useState<(string | null)[]>([]);
    const [title, setTitle] = useState('');
    const [category, setCategory] = useState<string>(initialCategory);
    const categories = useOrgList('document_categories');
    const [description, setDescription] = useState('');
    const [documentDate, setDocumentDate] = useState('');
    const [documentYear, setDocumentYear] = useState<number | null>(year ?? null);
    const [selectedFarm, setSelectedFarm] = useState(farmId ?? '');
    // Null: the organization's default for new documents.
    const [share, setShare] = useState<boolean | null>(null);
    const [busy, setBusy] = useState(false);
    const sharing = useSharingDefault();
    const { canAccess: canShare } = useCanAccess({ resource: 'document_shares', action: 'create' });
    const { targets } = useShareTargets({ farm_id: selectedFarm || null, producer_id: producerId }, open);
    const partners = targets.filter((target) => target.active).map((target) => target.partner.name);
    const sharesByDefault = sharing.value === 'all';
    const sharingOn = share ?? sharesByDefault;
    // Under "none", sharing at upload is for those who share documents anyway.
    const offersSharing = partners.length > 0 && (sharesByDefault || canShare);

    const { data: farms } = useGetList(
        'farms',
        { filter: { producer_id: producerId }, pagination: { page: 1, perPage: 100 }, sort: { field: 'name', order: 'ASC' } },
        { enabled: open && !farmId },
    );

    if (!canAccess) return null;

    const close = () => {
        if (busy) return;
        setOpen(false);
        setFiles([]);
        setSteps([]);
        setErrors([]);
        setTitle('');
        setCategory(initialCategory);
        setDescription('');
        setDocumentDate('');
        setDocumentYear(year ?? null);
        setSelectedFarm(farmId ?? '');
        setShare(null);
    };

    const pick = (picked: File[]) => {
        if (picked.length === 0) return;
        setFiles(picked);
        setSteps(picked.map(() => 'waiting'));
        setErrors(picked.map(() => null));
        setTitle(picked.length === 1 ? titleFromFileName(picked[0].name) : '');
        setDocumentDate((current) => current || fileDate(picked[0]));
        if (picked.every(looksLikeImage) && initialCategory === 'other' && categories.has('photo')) setCategory('photo');
    };

    // A photo just taken is added to those already picked (take several in a row), named after the moment.
    const fromCamera = (picked: File[]) => {
        if (picked.length === 0) return;
        const now = new Date();
        const stamp = now.toISOString().slice(0, 19).replace('T', '-').replace(/:/g, '');
        const shots = picked.map(
            (file, index) =>
                new File([file], `photo-${stamp}${files.length + index > 0 ? `-${files.length + index + 1}` : ''}.${file.type === 'image/png' ? 'png' : 'jpg'}`, {
                    type: file.type,
                    lastModified: file.lastModified,
                }),
        );
        const next = [...files, ...shots];
        pick(next);
        if (next.length === 1) setTitle(translate('app.documents.camera_title', { date: formatDateTime(now.toISOString(), locale) }));
    };

    const handleDrop = (event: DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        if (!busy) pick(Array.from(event.dataTransfer.files));
    };

    const describeError = (error: unknown): string => {
        if (error instanceof UploadError) return translate(error.message);
        if (error instanceof ImageNormalizeError) return translate(`app.documents.image_error.${error.code}`);
        const message = error instanceof Error ? error.message : String(error);
        if (/maximum allowed size|too large|413/i.test(message)) return translate('app.documents.too_large');
        if (/mime type|not supported|invalid_mime/i.test(message)) return translate('app.documents.type_not_allowed');
        if (/row-level security|not allowed|42501|403/i.test(message)) return translate('app.errors.not_allowed');
        // A database refusal arrives as an i18n key (see raise in dataProvider), or as the database's own words.
        return translate(message, { _: `${translate('app.documents.upload_failed')} (${message})` });
    };

    const setStep = (index: number, step: UploadStep) =>
        setSteps((current) => current.map((value, position) => (position === index ? step : value)));

    const handleUpload = async () => {
        setBusy(true);
        let failures = 0;
        for (const [index, file] of files.entries()) {
            if (steps[index] === 'done') continue;
            setErrors((current) => current.map((value, position) => (position === index ? null : value)));
            try {
                await uploadDocument(
                    file,
                    files.length === 1 ? title : titleFromFileName(file.name),
                    {
                        organizationId,
                        producerId,
                        farmId: selectedFarm || null,
                        farmPracticeId: farmPracticeId ?? null,
                        category,
                        description,
                        documentDate: documentDate || null,
                        year: documentYear,
                        shareOnUpload: offersSharing ? share : null,
                    },
                    (step) => setStep(index, step),
                );
            } catch (error) {
                failures += 1;
                setStep(index, 'failed');
                const message = describeError(error);
                setErrors((current) => current.map((value, position) => (position === index ? message : value)));
            }
        }
        setBusy(false);
        refresh();
        if (failures === 0) {
            notify('app.documents.uploaded', { type: 'success', messageArgs: { smart_count: files.length } });
            onUploaded?.(documentYear);
            close();
        } else {
            notify('app.documents.some_failed', { type: 'warning', messageArgs: { smart_count: failures } });
        }
    };

    const pending = steps.some((step) => step !== 'done');
    const asksYear = year !== undefined || YEARLY_CATEGORIES.has(category);

    return (
        <>
            {iconOnly ? (
                <Tooltip title={translate(label)}>
                    <IconButton size="small" onClick={() => setOpen(true)} aria-label={translate(label)}>
                        {icon ?? <UploadFileIcon fontSize="small" />}
                    </IconButton>
                </Tooltip>
            ) : (
                <Button variant={variant} size={size} startIcon={icon ?? <UploadFileIcon />} onClick={() => setOpen(true)}>
                    {translate(label)}
                </Button>
            )}
            <Dialog open={open} onClose={close} fullWidth maxWidth="sm">
                <DialogTitle>
                    {translate(label)}
                    {year !== undefined && documentYear != null ? ` · ${documentYear}` : ''}
                </DialogTitle>
                <DialogContent>
                    {/* A phone: the camera straight away, or the phone's files and photos. */}
                    {phone ? (
                        <Stack gap={1}>
                            <Stack direction="row" gap={1}>
                                {acceptsImages && (
                                    <Button variant="contained" startIcon={<PhotoCameraRoundedIcon />} disabled={busy} onClick={() => cameraRef.current?.click()} sx={bigButtonSx}>
                                        {translate('app.documents.take_photo')}
                                    </Button>
                                )}
                                <Button
                                    variant={acceptsImages ? 'outlined' : 'contained'}
                                    startIcon={<FolderOpenRoundedIcon />}
                                    disabled={busy}
                                    onClick={() => inputRef.current?.click()}
                                    sx={bigButtonSx}
                                >
                                    {translate('app.documents.choose_files')}
                                </Button>
                            </Stack>
                            <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center' }}>
                                {translate('app.documents.accepted')}
                            </Typography>
                        </Stack>
                    ) : (
                        <Box
                            role="button"
                            tabIndex={0}
                            onClick={() => !busy && inputRef.current?.click()}
                            onKeyDown={(event) => {
                                if ((event.key === 'Enter' || event.key === ' ') && !busy) inputRef.current?.click();
                            }}
                            onDragOver={(event) => event.preventDefault()}
                            onDrop={handleDrop}
                            sx={{
                                border: '2px dashed',
                                borderColor: 'divider',
                                borderRadius: 3,
                                p: 3.5,
                                textAlign: 'center',
                                cursor: busy ? 'default' : 'pointer',
                                bgcolor: 'background.default',
                                transition: 'border-color 0.2s',
                                '&:hover': { borderColor: busy ? 'divider' : 'primary.main' },
                            }}
                        >
                            <UploadFileIcon color="action" />
                            <Typography variant="body2">{translate('app.documents.drop_here')}</Typography>
                            <Typography variant="caption" color="text.secondary">
                                {translate('app.documents.accepted')}
                            </Typography>
                        </Box>
                    )}
                    <input
                        ref={inputRef}
                        type="file"
                        multiple
                        hidden
                        accept={accept}
                        onChange={(event) => {
                            pick(Array.from(event.target.files ?? []));
                            event.target.value = '';
                        }}
                    />
                    {acceptsImages && (
                        <input
                            ref={cameraRef}
                            type="file"
                            hidden
                            accept="image/*"
                            capture="environment"
                            onChange={(event) => {
                                fromCamera(Array.from(event.target.files ?? []));
                                event.target.value = '';
                            }}
                        />
                    )}

                    {files.length > 0 && (
                        <Stack component="ul" gap={1} sx={{ listStyle: 'none', p: 0, my: 2 }}>
                            {files.map((file, index) => (
                                <Box component="li" key={`${file.name}-${index}`}>
                                    <Stack direction="row" alignItems="center" gap={1}>
                                        <Typography variant="body2" noWrap sx={{ flex: 1, minWidth: 0 }}>
                                            {file.name}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary">
                                            {formatBytes(file.size, locale)}
                                        </Typography>
                                        <Chip
                                            size="small"
                                            color={STEP_COLORS[steps[index]]}
                                            label={translate(`app.documents.step.${steps[index]}`)}
                                        />
                                    </Stack>
                                    {errors[index] && (
                                        <Typography variant="caption" color="error">
                                            {errors[index]}
                                        </Typography>
                                    )}
                                </Box>
                            ))}
                        </Stack>
                    )}

                    <Stack gap={2} sx={{ mt: 2 }}>
                        {files.length === 1 && (
                            <TextField
                                label={translate('resources.documents.fields.title')}
                                value={title}
                                onChange={(event) => setTitle(event.target.value)}
                                inputProps={{ maxLength: 200 }}
                                required
                            />
                        )}
                        {files.length > 1 && <Alert severity="info">{translate('app.documents.titles_from_names')}</Alert>}
                        <Stack direction={{ xs: 'column', sm: 'row' }} gap={2}>
                            <TextField
                                select
                                label={translate('resources.documents.fields.category')}
                                value={category}
                                onChange={(event) => setCategory(event.target.value)}
                                sx={{ flex: 1 }}
                            >
                                {categories.pickable([category]).map((code) => {
                                    const kind = categories.view(code);
                                    return (
                                        <MenuItem key={code} value={code}>
                                            {kind.emoji} {kind.name}
                                        </MenuItem>
                                    );
                                })}
                            </TextField>
                            <TextField
                                type="date"
                                label={translate('resources.documents.fields.document_date')}
                                value={documentDate}
                                onChange={(event) => setDocumentDate(event.target.value)}
                                InputLabelProps={{ shrink: true }}
                                helperText={translate('app.documents.date_hint')}
                                sx={{ flex: 1 }}
                            />
                        </Stack>
                        {asksYear && (
                            <YearPicker
                                label={translate('resources.documents.fields.year')}
                                value={documentYear}
                                onChange={setDocumentYear}
                                include={year !== undefined ? [year] : []}
                                helperText={translate('app.documents.year_hint')}
                                className="upload-year"
                            />
                        )}
                        {!farmId && (farms?.length ?? 0) > 0 && (
                            <TextField
                                select
                                label={translate('resources.documents.fields.farm_id')}
                                value={selectedFarm}
                                onChange={(event) => setSelectedFarm(event.target.value)}
                                helperText={translate('app.documents.farm_hint')}
                            >
                                <MenuItem value="">{translate('app.documents.no_farm')}</MenuItem>
                                {(farms ?? []).map((farm) => (
                                    <MenuItem key={farm.id} value={farm.id}>
                                        {farm.name}
                                    </MenuItem>
                                ))}
                            </TextField>
                        )}
                        <TextField
                            label={translate('resources.documents.fields.description')}
                            value={description}
                            onChange={(event) => setDescription(event.target.value)}
                            multiline
                            minRows={2}
                            inputProps={{ maxLength: 5000 }}
                        />
                        {offersSharing && (
                            <Stack
                                component="label"
                                direction="row"
                                gap={1.25}
                                alignItems="center"
                                sx={{
                                    p: 1.25,
                                    pl: 1.75,
                                    borderRadius: '12px',
                                    cursor: 'pointer',
                                    border: '1px solid',
                                    borderColor: sharingOn ? 'primary.main' : tokens.divider,
                                    bgcolor: sharingOn ? tint(tokens.primary, 6, tokens.paper) : 'background.paper',
                                }}
                            >
                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                        {translate('app.sharing.upload_label')}
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary" component="p">
                                        {sharingOn
                                            ? translate('app.sharing.upload_on', { partners: partners.join(', ') })
                                            : translate('app.sharing.upload_off')}
                                        {share === null ? ` ${translate(`app.sharing.upload_default.${sharing.value}`)}` : ''}
                                    </Typography>
                                </Box>
                                <Switch
                                    checked={sharingOn}
                                    disabled={busy}
                                    onChange={(event) => setShare(event.target.checked)}
                                    slotProps={{ input: { 'aria-label': translate('app.sharing.upload_label') } }}
                                />
                            </Stack>
                        )}
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button onClick={close} disabled={busy}>
                        {translate('ra.action.cancel')}
                    </Button>
                    <Button
                        variant="contained"
                        onClick={handleUpload}
                        disabled={busy || files.length === 0 || !pending || (files.length === 1 && !title.trim())}
                    >
                        {translate('app.documents.upload')}
                    </Button>
                </DialogActions>
            </Dialog>
        </>
    );
};
