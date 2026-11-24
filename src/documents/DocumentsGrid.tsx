import type { ReactNode } from 'react';
import { Box, Card, CardActionArea, Stack, Typography } from '@mui/material';
import {
    Datagrid,
    Pagination,
    RecordContextProvider,
    ReferenceField,
    ReferenceManyField,
    useGetList,
    useListContext,
    useLocaleState,
    useRecordContext,
    useTranslate,
} from 'react-admin';
import { useNavigate } from 'react-router-dom';
import { CodeField } from '../common/fields';
import { CalendarDateField, LocalDateField } from '../common/localized';
import { SectionCard } from '../common/SectionCard';
import { DocumentsIcon } from '../icons';
import { formatBytes, formatDate } from '../lib/format';
import { tokens } from '../theme';
import { DocumentFilterBar, useDocumentsView } from './DocumentFilterBar';
import {
    DocumentThumbnailField,
    FILE_KIND_COLORS,
    FileButtonsField,
    FileKindIcon,
    FileSizeField,
    TitleField,
    type DocumentRecord,
} from './fields';
import { useSignedUrl } from './storage';
import { UploadDocumentsButton } from './UploadDocumentsButton';

const EmptyDocuments = () => {
    const translate = useTranslate();
    return (
        <Box sx={{ py: 5, textAlign: 'center' }}>
            <Typography sx={{ fontSize: 34, lineHeight: 1 }} aria-hidden>
                🗂️
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {translate('app.documents.empty')}
            </Typography>
        </Box>
    );
};

export const DocumentsTable = ({ showProducer = false, showFarm = false }: { showProducer?: boolean; showFarm?: boolean }) => (
    <Datagrid rowClick="show" bulkActionButtons={false} empty={<EmptyDocuments />} resource="documents">
        <DocumentThumbnailField label="" />
        <TitleField source="title" />
        {showProducer && <ReferenceField source="producer_id" reference="producers" link={false} />}
        <CodeField source="category" group="document_category" />
        <CalendarDateField source="document_date" emptyText="—" />
        {showFarm && <ReferenceField source="farm_id" reference="farms" link={false} emptyText="—" />}
        <FileSizeField source="size_bytes" />
        <LocalDateField source="created_at" />
        <FileButtonsField label="" />
    </Datagrid>
);

const DocumentCard = () => {
    const document = useRecordContext<DocumentRecord>();
    const translate = useTranslate();
    const [locale] = useLocaleState();
    const navigate = useNavigate();
    const { data: url } = useSignedUrl(document?.thumbnail_path);
    if (!document) return null;
    const color = FILE_KIND_COLORS[document.file_kind] ?? FILE_KIND_COLORS.other;
    return (
        <Card sx={{ height: '100%' }}>
            <CardActionArea onClick={() => navigate(`/documents/${document.id}/show`)} sx={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'stretch' }}>
                <Box sx={{ height: 128, bgcolor: `${color}12`, display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
                    {url ? (
                        <Box component="img" src={url} alt="" loading="lazy" sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                        <FileKindIcon kind={document.file_kind} size={46} />
                    )}
                </Box>
                <Box sx={{ p: 1.5, flex: 1 }}>
                    <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>
                        {document.title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" component="p" noWrap>
                        {translate(`app.document_category.${document.category}`)}
                        {document.version_number > 1 ? ` · v${document.version_number}` : ''}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" component="p" noWrap>
                        {formatDate(document.created_at, locale)}
                        {document.size_bytes ? ` · ${formatBytes(document.size_bytes, locale)}` : ''}
                    </Typography>
                </Box>
            </CardActionArea>
        </Card>
    );
};

export const DocumentCards = () => {
    const { data = [], isPending } = useListContext<DocumentRecord>();
    if (!isPending && data.length === 0) return <EmptyDocuments />;
    return (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(190px, 100%), 1fr))', gap: 1.5 }}>
            {data.map((document) => (
                <ReferenceRecord key={document.id} record={document} />
            ))}
        </Box>
    );
};

// A record context per card, so the card reads like any field.
const ReferenceRecord = ({ record }: { record: DocumentRecord }) => (
    <RecordContextProvider value={record}>
        <DocumentCard />
    </RecordContextProvider>
);

/** Table or cards, as the user last chose. */
export const DocumentsView = (props: { showProducer?: boolean; showFarm?: boolean }) => {
    const [view] = useDocumentsView();
    return view === 'cards' ? <DocumentCards /> : <DocumentsTable {...props} />;
};

/**
 * The Documents tab of a producer, or of a farm (files uploaded there are
 * filed under that farm). The record in context is the producer or the farm.
 */
export const DocumentsTab = ({ of }: { of: 'producer' | 'farm' }) => {
    const record = useRecordContext();
    if (!record) return null;
    const producerId = String(of === 'producer' ? record.id : record.producer_id);
    return (
        <SectionCard
            title="app.tabs.documents"
            icon={<DocumentsIcon />}
            action={
                <UploadDocumentsButton
                    producerId={producerId}
                    organizationId={String(record.organization_id)}
                    farmId={of === 'farm' ? String(record.id) : undefined}
                />
            }
        >
            <ReferenceManyField
                reference="documents"
                target={of === 'producer' ? 'producer_id' : 'farm_id'}
                sort={{ field: 'created_at', order: 'DESC' }}
                perPage={25}
                pagination={<Pagination rowsPerPageOptions={[25, 50, 100]} />}
                label={false}
            >
                <DocumentFilterBar />
                <DocumentsView showFarm={of === 'producer'} />
            </ReferenceManyField>
        </SectionCard>
    );
};

/** Right-hand block of a profile: the latest documents, each with its title. */
export const LatestDocumentsCard = ({ filter, documentsPath }: { filter: Record<string, string>; documentsPath: string }) => {
    const translate = useTranslate();
    const [locale] = useLocaleState();
    const navigate = useNavigate();
    return (
        <SectionCard
            title="app.documents.latest"
            icon={<DocumentsIcon size={20} />}
            action={
                <Box component="span">
                    <Typography
                        component="button"
                        type="button"
                        onClick={() => navigate(documentsPath)}
                        sx={{ border: 0, bgcolor: 'transparent', color: 'primary.main', fontWeight: 700, cursor: 'pointer', fontSize: 13.5, p: 0.5 }}
                    >
                        {translate('app.documents.all')}
                    </Typography>
                </Box>
            }
        >
            <ReferenceList filter={filter}>
                {(documents) =>
                    documents.length === 0 ? (
                        <Typography variant="body2" color="text.secondary">
                            {translate('app.documents.empty')}
                        </Typography>
                    ) : (
                        <Stack component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }} gap={0.5}>
                            {documents.map((document) => (
                                <Box component="li" key={document.id}>
                                    <Box
                                        component="button"
                                        type="button"
                                        onClick={() => navigate(`/documents/${document.id}/show`)}
                                        sx={{
                                            width: '100%',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: 1.25,
                                            p: 0.75,
                                            border: 0,
                                            borderRadius: '10px',
                                            bgcolor: 'transparent',
                                            cursor: 'pointer',
                                            textAlign: 'left',
                                            font: 'inherit',
                                            color: 'inherit',
                                            '&:hover': { bgcolor: tokens.surface },
                                        }}
                                    >
                                        <SmallThumbnail document={document} />
                                        <Box sx={{ minWidth: 0, flex: 1 }}>
                                            <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                                                {document.title}
                                            </Typography>
                                            <Typography variant="caption" color="text.secondary" noWrap component="p">
                                                {translate(`app.document_category.${document.category}`)} · {formatDate(document.created_at, locale)}
                                            </Typography>
                                        </Box>
                                    </Box>
                                </Box>
                            ))}
                        </Stack>
                    )
                }
            </ReferenceList>
        </SectionCard>
    );
};

const SmallThumbnail = ({ document }: { document: DocumentRecord }) => {
    const { data: url } = useSignedUrl(document.thumbnail_path);
    const color = FILE_KIND_COLORS[document.file_kind] ?? FILE_KIND_COLORS.other;
    return (
        <Box
            sx={{
                width: 40,
                height: 40,
                flexShrink: 0,
                borderRadius: '10px',
                overflow: 'hidden',
                display: 'grid',
                placeItems: 'center',
                bgcolor: `${color}14`,
                border: `1px solid ${tokens.divider}`,
            }}
        >
            {url ? (
                <Box component="img" src={url} alt="" sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
                <FileKindIcon kind={document.file_kind} size={20} />
            )}
        </Box>
    );
};

const ReferenceList = ({ filter, children }: { filter: Record<string, string>; children: (documents: DocumentRecord[]) => ReactNode }) => {
    const { data = [], isPending } = useGetList<DocumentRecord>('documents', {
        filter,
        pagination: { page: 1, perPage: 5 },
        sort: { field: 'created_at', order: 'DESC' },
    });
    if (isPending) return null;
    return <>{children(data)}</>;
};
