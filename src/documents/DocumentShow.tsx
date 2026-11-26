import { Box, Card, Chip, Skeleton, Stack, Typography } from '@mui/material';
import {
    DateInput,
    DeleteButton,
    ReferenceInput,
    SelectInput,
    Show,
    TextInput,
    maxLength,
    required,
    useGetOne,
    useLocaleState,
    useRecordContext,
    useTranslate,
} from 'react-admin';
import { useWatch } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { YearInput } from '../common/YearInput';
import { InlineEditSection } from '../common/InlineEditSection';
import { FormGrid, IconTile, Info, InfoGrid } from '../common/SectionCard';
import { FarmsIcon, NotesIcon, ProducersIcon } from '../icons';
import { formatBytes, formatCalendarDate, formatDateTime } from '../lib/format';
import { tokens } from '../theme';
import { DocumentSharingCard } from '../sharing/DocumentSharingCard';
import { useCompact } from '../compact/useCompact';
import { DocumentVersionsCard } from './DocumentVersions';
import { FileActionBar, PhonePdfCard } from './FileActions';
import { FILE_KIND_COLORS, FileButtons, FileKindIcon, YEARLY_CATEGORIES, type DocumentRecord } from './fields';
import { useSignedUrl } from './storage';
import { OptionChip, useOrgList } from '../orgLists/orgLists';

const DocumentTitle = () => {
    const record = useRecordContext<DocumentRecord>();
    return <span>{record?.title ?? ''}</span>;
};

/** Images and PDFs show in the page; other files offer open and download. */
const DocumentPreview = ({ document }: { document: DocumentRecord }) => {
    const translate = useTranslate();
    const phone = useCompact();
    const previewable = document.file_kind === 'image' || (document.file_kind === 'pdf' && !phone);
    const { data: url } = useSignedUrl(previewable ? document.file_path : null);
    if (phone && document.file_kind === 'pdf') return <PhonePdfCard document={document} />;

    if (previewable && !url) return <Skeleton variant="rounded" height={460} sx={{ borderRadius: 3 }} />;
    if (document.file_kind === 'image' && url) {
        return (
            <Box sx={{ bgcolor: tokens.surfaceSunken, borderRadius: 3, p: 1.5, display: 'grid', placeItems: 'center' }}>
                <Box component="img" src={url} alt={document.title} sx={{ display: 'block', maxWidth: '100%', maxHeight: '72vh', borderRadius: 2 }} />
            </Box>
        );
    }
    if (document.file_kind === 'pdf' && url) {
        return (
            <Box
                component="iframe"
                src={url}
                title={document.title}
                sx={{ width: '100%', height: '75vh', border: 1, borderColor: 'divider', borderRadius: 3, bgcolor: '#fff' }}
            />
        );
    }
    const color = FILE_KIND_COLORS[document.file_kind] ?? FILE_KIND_COLORS.other;
    return (
        <Box sx={{ borderRadius: 3, bgcolor: `${color}0f`, border: `1px dashed ${color}55`, py: 7, textAlign: 'center' }}>
            <FileKindIcon kind={document.file_kind} size={64} />
            <Typography sx={{ fontWeight: 700, mt: 1 }}>{document.file_name}</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                {translate('app.documents.no_preview')}
            </Typography>
            {!phone && (
                <Box sx={{ display: 'inline-flex' }}>
                    <FileButtons document={document} />
                </Box>
            )}
        </Box>
    );
};

const DetailsView = () => {
    const record = useRecordContext<DocumentRecord>();
    const categories = useOrgList('document_categories');
    const [locale] = useLocaleState();
    const { data: farm } = useGetOne('farms', { id: record?.farm_id ?? '' }, { enabled: Boolean(record?.farm_id) });
    if (!record) return null;
    return (
        <InfoGrid>
            <Info label="resources.documents.fields.title" full>
                {record.title}
            </Info>
            <Info label="resources.documents.fields.category">{categories.label(record.category)}</Info>
            <Info label="resources.documents.fields.document_date">
                {record.document_date ? formatCalendarDate(record.document_date, locale) : null}
            </Info>
            {(record.year != null || YEARLY_CATEGORIES.has(record.category)) && (
                <Info label="resources.documents.fields.year">{record.year}</Info>
            )}
            <Info label="resources.documents.fields.farm_id">{farm?.name}</Info>
            <Info label="resources.documents.fields.file_name">{record.file_name}</Info>
            <Info label="resources.documents.fields.size_bytes">
                {record.size_bytes != null ? formatBytes(record.size_bytes, locale) : null}
            </Info>
            <Info label="app.documents.dimensions">
                {record.image_width ? `${record.image_width} × ${record.image_height} px` : null}
            </Info>
            <Info label="resources.documents.fields.created_at">{formatDateTime(record.created_at, locale)}</Info>
            <Info label="resources.documents.fields.description" full>
                {record.description ? <Box sx={{ whiteSpace: 'pre-wrap' }}>{record.description}</Box> : null}
            </Info>
        </InfoGrid>
    );
};

const DetailsForm = () => {
    const record = useRecordContext<DocumentRecord>();
    const [category, year] = useWatch({ name: ['category', 'year'] });
    // The categories offered, and the document's own if it is no longer offered.
    const categories = useOrgList('document_categories');
    const categoryChoices = categories.pickable([record?.category]).map((code) => {
        const kind = categories.view(code);
        return { id: code, name: `${kind.emoji} ${kind.name}` };
    });
    return (
        <>
            <TextInput source="title" validate={[required(), maxLength(200)]} />
            <FormGrid>
                <SelectInput source="category" choices={categoryChoices} translateChoice={false} validate={required()} />
                <DateInput source="document_date" helperText="app.documents.date_hint" size="medium" />
                {(year != null || YEARLY_CATEGORIES.has(category)) && <YearInput source="year" helperText="app.documents.year_hint" />}
            </FormGrid>
            <ReferenceInput source="farm_id" reference="farms" filter={{ producer_id: record?.producer_id }}>
                <SelectInput optionText="name" emptyText="app.documents.no_farm" />
            </ReferenceInput>
            <TextInput source="description" multiline minRows={3} validate={maxLength(5000)} />
        </>
    );
};

const DocumentHeader = ({ document }: { document: DocumentRecord }) => {
    const translate = useTranslate();
    const categories = useOrgList('document_categories');
    const phone = useCompact();
    const { data: producer } = useGetOne('producers', { id: document.producer_id });
    const { data: farm } = useGetOne('farms', { id: document.farm_id ?? '' }, { enabled: Boolean(document.farm_id) });
    return (
        <Card sx={{ p: { xs: 2, md: 2.5 }, mb: phone ? 1.5 : 2.5 }}>
            <Stack direction={phone ? 'row' : { xs: 'column', md: 'row' }} gap={phone ? 1.5 : 2} alignItems={phone ? 'flex-start' : { md: 'center' }}>
                <IconTile size={phone ? 46 : 56}>
                    <FileKindIcon kind={document.file_kind} size={phone ? 26 : 30} />
                </IconTile>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="h5" sx={{ fontWeight: 800, lineHeight: 1.2, wordBreak: 'break-word', fontSize: phone ? 19 : undefined }}>
                        {document.title}
                    </Typography>
                    <Stack direction="row" gap={0.75} flexWrap="wrap" sx={{ mt: 1 }}>
                        <OptionChip type={categories.view(document.category)} />
                        <Chip size="small" color="primary" variant="outlined" label={translate('app.versions.version', { version: document.version_number })} />
                        {producer && (
                            <Chip
                                size="small"
                                variant="outlined"
                                icon={<ProducersIcon size={16} />}
                                label={producer.display_name}
                                component={Link}
                                to={`/producers/${producer.id}/show/documents`}
                                clickable
                            />
                        )}
                        {farm && (
                            <Chip
                                size="small"
                                variant="outlined"
                                icon={<FarmsIcon size={16} />}
                                label={farm.name}
                                component={Link}
                                to={`/farms/${farm.id}/show`}
                                clickable
                            />
                        )}
                    </Stack>
                </Box>
                {!phone && (
                    <Stack direction="row" gap={1} alignItems="center">
                        <FileButtons document={document} />
                        <DeleteDocumentButton document={document} />
                    </Stack>
                )}
            </Stack>
            {phone && (
                <Box sx={{ mt: 1.75 }}>
                    <FileActionBar document={document} />
                </Box>
            )}
        </Card>
    );
};

const DeleteDocumentButton = ({ document }: { document: DocumentRecord }) => (
    <DeleteButton
        mutationMode="pessimistic"
        redirect={() => `/producers/${document.producer_id}/show/documents`}
        confirmTitle="app.documents.delete_title"
        confirmContent="app.documents.delete_body"
    />
);

const DocumentShowContent = () => {
    const record = useRecordContext<DocumentRecord>();
    const phone = useCompact();
    if (!record) return null;
    return (
        <>
            <DocumentHeader document={record} />
            <Box
                sx={{
                    display: 'grid',
                    gap: phone ? 1.5 : 2.5,
                    gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 3fr) minmax(340px, 2fr)' },
                    alignItems: 'start',
                }}
            >
                <Card sx={{ p: phone ? 1 : 1.5 }}>
                    <DocumentPreview document={record} />
                </Card>
                <Stack gap={phone ? 1.5 : 2.5}>
                    <InlineEditSection title="app.documents.details" icon={<NotesIcon />} view={<DetailsView />} form={<DetailsForm />} />
                    <DocumentSharingCard document={record} />
                    <DocumentVersionsCard document={record} />
                    {/* On a phone the delete is out of the way, at the end of the page. */}
                    {phone && (
                        <Box sx={{ display: 'flex', justifyContent: 'center', pt: 0.5 }}>
                            <DeleteDocumentButton document={record} />
                        </Box>
                    )}
                </Stack>
            </Box>
        </>
    );
};

export const DocumentShow = () => (
    <Show title={<DocumentTitle />} actions={false} component="div">
        <DocumentShowContent />
    </Show>
);
