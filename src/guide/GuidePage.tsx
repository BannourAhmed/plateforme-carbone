import type { MouseEvent, ReactNode } from 'react';
import { Box, Card, Chip, Stack, Typography } from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import { Title, useLocaleState, useTranslate } from 'react-admin';
import { TriStateDot } from '../common/fields';
import { PRACTICE_SCOPE_EMOJI } from '../domain';
import { DocumentsIcon, PracticesIcon, ProgramIcon, ProjectsIcon } from '../icons';
import { PracticeChip } from '../practices/PracticeChip';
import { usePracticeCatalogue } from '../practices/usePracticeCatalogue';
import { tokens } from '../theme';
import { GUIDE, type GuideColumn } from './content';

const Heading = ({ id, icon, children }: { id: string; icon?: ReactNode; children: ReactNode }) => (
    <Stack direction="row" alignItems="center" gap={1.25} sx={{ mt: 5, mb: 1.5, scrollMarginTop: 80 }} id={id}>
        {icon}
        <Typography variant="h5" component="h2" sx={{ fontWeight: 800 }}>
            {children}
        </Typography>
    </Stack>
);

/** One column of the workbook: where it is, what it says, why; a table row on wide screens, a card on phones. */
const ColumnRow = ({ column, labels }: { column: GuideColumn; labels: (typeof GUIDE)['fr']['labels'] }) => (
    <Box
        sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '220px 210px minmax(0, 1fr) minmax(0, 1fr)' },
            gap: { xs: 0.75, md: 2 },
            py: 1.5,
            px: { xs: 1.5, md: 2 },
            borderTop: `1px solid ${tokens.divider}`,
            '&:first-of-type': { borderTop: 0 },
        }}
    >
        <Box>
            <Typography sx={{ fontWeight: 800, fontSize: 14.5 }}>{column.column}</Typography>
            <Stack direction="row" gap={0.5} flexWrap="wrap" sx={{ mt: 0.5 }}>
                {column.computed && <Chip size="small" color="success" variant="outlined" label={labels.computed} />}
                {(column.options ?? []).map((option) => (
                    <Chip key={option} size="small" label={option} sx={{ height: 22, fontSize: 12 }} />
                ))}
            </Stack>
        </Box>
        <Typography variant="body2" color="primary" sx={{ fontWeight: 600 }}>
            <Box component="span" sx={{ display: { md: 'none' }, color: 'text.secondary', fontWeight: 700 }}>
                {labels.where} :{' '}
            </Box>
            {column.where}
        </Typography>
        <Typography variant="body2">
            <Box component="span" sx={{ display: { md: 'none' }, color: 'text.secondary', fontWeight: 700 }}>
                {labels.means} :{' '}
            </Box>
            {column.means}
        </Typography>
        <Typography variant="body2" color="text.secondary">
            <Box component="span" sx={{ display: { md: 'none' }, fontWeight: 700 }}>
                {labels.why} :{' '}
            </Box>
            {column.why}
        </Typography>
    </Box>
);

const SheetGuide = ({ groups, labels }: { groups: { title: string; columns: GuideColumn[] }[]; labels: (typeof GUIDE)['fr']['labels'] }) => (
    <Stack gap={2}>
        {groups.map((group) => (
            <Card key={group.title} sx={{ overflow: 'hidden' }}>
                <Box sx={{ px: 2, py: 1.25, bgcolor: tokens.surface, borderBottom: `1px solid ${tokens.divider}` }}>
                    <Typography sx={{ fontWeight: 800 }}>{group.title}</Typography>
                </Box>
                <Box
                    sx={{
                        display: { xs: 'none', md: 'grid' },
                        gridTemplateColumns: '220px 210px minmax(0, 1fr) minmax(0, 1fr)',
                        gap: 2,
                        px: 2,
                        py: 0.75,
                        borderBottom: `1px solid ${tokens.divider}`,
                        typography: 'caption',
                        fontWeight: 700,
                        color: 'text.secondary',
                    }}
                >
                    <span />
                    <span>{labels.where}</span>
                    <span>{labels.means}</span>
                    <span>{labels.why}</span>
                </Box>
                {group.columns.map((column) => (
                    <ColumnRow key={column.column} column={column} labels={labels} />
                ))}
            </Card>
        ))}
    </Stack>
);

/** The program's guide: the workbook's columns, the platform's rules, the incentives and the legend. */
export const GuidePage = () => {
    const [locale] = useLocaleState();
    const translate = useTranslate();
    const guide = GUIDE[locale === 'en' ? 'en' : 'fr'];
    const { practices } = usePracticeCatalogue();
    const sections = [
        ['journey', guide.toc.journey],
        ['smart', guide.toc.smart],
        ['dashboard', guide.toc.dashboard],
        ['practices', guide.toc.practices],
        ['incentives', guide.toc.incentives],
        ['legend', guide.toc.legend],
        ['catalogue', guide.toc.catalogue],
    ] as const;

    return (
        <Box sx={{ pt: 1, pb: 6, maxWidth: 1180 }}>
            <Title title={guide.title} />
            <Box
                sx={{
                    p: { xs: 2.5, md: 3.5 },
                    borderRadius: '18px',
                    color: '#fff',
                    background: tokens.hero,
                }}
            >
                <Typography variant="h4" component="h1" sx={{ fontWeight: 800 }}>
                    {guide.title}
                </Typography>
                <Typography sx={{ mt: 1, opacity: 0.9, maxWidth: 820, lineHeight: 1.55 }}>{guide.intro}</Typography>
                <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 2 }}>
                    {sections.map(([id, label]) => (
                        <Chip
                            key={id}
                            label={label}
                            component="a"
                            href={`#${id}`}
                            onClick={(event: MouseEvent) => {
                                // Hash routing: scroll to the section instead of changing the route.
                                event.preventDefault();
                                document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
                            }}
                            clickable
                            sx={{ bgcolor: 'rgba(255,255,255,0.16)', color: '#fff', '&:hover': { bgcolor: 'rgba(255,255,255,0.28)' } }}
                        />
                    ))}
                </Stack>
            </Box>

            <Heading id="journey" icon={<ProjectsIcon size={28} />}>
                {guide.toc.journey}
            </Heading>
            <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' } }}>
                {guide.journey.map((step, index) => (
                    <Card key={step.title} sx={{ p: 2 }}>
                        <Stack direction="row" gap={1.25} alignItems="center">
                            <Box sx={{ width: 30, height: 30, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: 'primary.main', color: 'primary.contrastText', fontWeight: 800, flexShrink: 0 }}>
                                {index + 1}
                            </Box>
                            <Typography sx={{ fontWeight: 800 }}>{step.title}</Typography>
                        </Stack>
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                            {step.body}
                        </Typography>
                    </Card>
                ))}
            </Box>

            <Heading id="smart" icon={<ProgramIcon size={28} />}>
                {guide.toc.smart}
            </Heading>
            <Card sx={{ p: 2 }}>
                <Stack component="ul" gap={1.25} sx={{ listStyle: 'none', m: 0, p: 0 }}>
                    {guide.smart.map((line) => (
                        <Stack key={line} component="li" direction="row" gap={1.25} alignItems="flex-start">
                            <CheckCircleOutlineIcon color="success" fontSize="small" sx={{ mt: 0.25 }} />
                            <Typography variant="body2">{line}</Typography>
                        </Stack>
                    ))}
                </Stack>
            </Card>

            <Heading id="dashboard" icon={<DocumentsIcon size={28} />}>
                {guide.toc.dashboard}
            </Heading>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {guide.dashboard.intro}
            </Typography>
            <SheetGuide groups={guide.dashboard.groups} labels={guide.labels} />

            <Heading id="practices" icon={<PracticesIcon size={28} />}>
                {guide.toc.practices}
            </Heading>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {guide.practices.intro}
            </Typography>
            <SheetGuide groups={guide.practices.groups} labels={guide.labels} />

            <Heading id="incentives" icon={<ProgramIcon size={28} />}>
                {guide.toc.incentives}
            </Heading>
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' } }}>
                {[guide.incentives.adoption, guide.incentives.performance].map((incentive) => (
                    <Card key={incentive.title} sx={{ p: 2.5 }}>
                        <Typography sx={{ fontWeight: 800, fontSize: 17 }}>{incentive.title}</Typography>
                        <Typography variant="body2" sx={{ mt: 1 }}>
                            {incentive.rule}
                        </Typography>
                        <Box sx={{ mt: 1.5, p: 1.5, borderRadius: 2.5, bgcolor: tokens.surface, border: `1px solid ${tokens.divider}` }}>
                            {incentive.example.map((line, index) => (
                                <Typography
                                    key={line}
                                    variant="body2"
                                    sx={{ fontWeight: index === incentive.example.length - 1 ? 800 : 500, mt: index === 0 ? 0 : 0.5 }}
                                >
                                    {line}
                                </Typography>
                            ))}
                        </Box>
                    </Card>
                ))}
            </Box>

            <Heading id="legend">{guide.toc.legend}</Heading>
            <Card sx={{ p: 2 }}>
                <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' } }}>
                    {guide.legend.map((item) => (
                        <Stack key={item.value} direction="row" gap={1.5} alignItems="center">
                            <Box sx={{ minWidth: 110 }}>
                                <TriStateDot value={item.value} />
                            </Box>
                            <Typography variant="body2" color="text.secondary">
                                {item.meaning}
                            </Typography>
                        </Stack>
                    ))}
                </Box>
            </Card>

            <Heading id="catalogue" icon={<PracticesIcon size={28} />}>
                {guide.toc.catalogue}
            </Heading>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {guide.catalogue}
            </Typography>
            <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' } }}>
                {practices
                    .filter((practice) => practice.active)
                    .map((practice) => (
                        <Card key={practice.id} sx={{ p: 2 }}>
                            <PracticeChip practice={practice} tooltip={false} />
                            {practice.scope && (
                                <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.5 }}>
                                    {PRACTICE_SCOPE_EMOJI[practice.scope]} {translate(`app.practice_scope.${practice.scope}`)}
                                </Typography>
                            )}
                            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
                                {practice.description}
                            </Typography>
                        </Card>
                    ))}
            </Box>
        </Box>
    );
};
