import { useMemo, type ReactNode } from 'react';
import { MenuItem, TextField } from '@mui/material';
import { useGetList, useListContext, useLocaleState, useTranslate, type RaRecord } from 'react-admin';
import { FilterBar, MultiPicker, ToggleChips } from '../common/FilterBar';
import { PROJECT_STATUS_COLORS, PROJECT_STATUSES, type PartnerType } from '../domain';
import { PartnerLogo, type PartnerLike } from '../partners/PartnerLogo';
import { ProducerAvatar } from '../producers/ProducerAvatar';

// The projects list's filters: words, status, who takes part, and the year a
// project runs in. Partners and producers (through their farms) are matched
// through the projects' own lists (see LINKED_FILTERS in the data provider).

type PartnerOption = PartnerLike & { partner_types: PartnerType[]; city: string | null };
type ProducerOption = RaRecord & { organization_id: string; display_name: string; avatar_path: string | null; city: string | null };
type ProjectDates = { id: string; start_date: string | null; end_date: string | null };

const ALL_LINKS = { pagination: { page: 1, perPage: 1000 }, sort: { field: 'created_at', order: 'ASC' } } as const;

/** Each entity once, by name. */
const unique = <T extends RaRecord>(items: (T | null | undefined)[], name: (item: T) => string, locale: string) =>
    [...new Map(items.filter((item): item is T => Boolean(item)).map((item) => [String(item.id), item])).values()].sort((a, b) =>
        name(a).localeCompare(name(b), locale),
    );

/** Every year a project runs in, from the earliest start to the latest end, this year included. */
const projectYears = (projects: ProjectDates[], picked: string | undefined) => {
    const thisYear = new Date().getFullYear();
    let first = thisYear;
    let last = thisYear;
    for (const project of projects) {
        for (const date of [project.start_date, project.end_date]) {
            const year = date ? Number(date.slice(0, 4)) : NaN;
            if (Number.isInteger(year)) {
                first = Math.min(first, year);
                last = Math.max(last, year);
            }
        }
    }
    first = Math.max(first, last - 50);
    const years = Array.from({ length: last - first + 1 }, (_, index) => last - index);
    const pickedYear = Number(picked);
    if (picked && Number.isInteger(pickedYear) && !years.includes(pickedYear)) years.push(pickedYear);
    return years;
};

/** Partners and producers who take part in a project, and the years the projects cover. */
const useFilterChoices = (yearPicked: string | undefined) => {
    const [locale] = useLocaleState();
    const { data: partnerLinks = [] } = useGetList<RaRecord & { partner: PartnerOption | null; project: ProjectDates | null }>(
        'project_partners',
        ALL_LINKS,
    );
    const { data: producerLinks = [] } = useGetList<RaRecord & { producer: ProducerOption | null }>('project_farms', ALL_LINKS);
    return useMemo(
        () => ({
            partners: unique(partnerLinks.map((link) => link.partner), (partner) => partner.name, locale),
            producers: unique(producerLinks.map((link) => link.producer), (producer) => producer.display_name, locale),
            // Every project has a partner: their links reach every project.
            years: projectYears(
                partnerLinks.map((link) => link.project).filter((project): project is ProjectDates => Boolean(project)),
                yearPicked,
            ),
        }),
        [partnerLinks, producerLinks, locale, yearPicked],
    );
};

export const ProjectFilterBar = ({ action }: { action?: ReactNode }) => {
    const translate = useTranslate();
    const { filterValues, setFilters, total } = useListContext();
    const year = filterValues.active_in ? String(filterValues.active_in) : undefined;
    const { partners, producers, years } = useFilterChoices(year);

    return (
        <FilterBar
            placeholder={translate('app.projects.search')}
            folded={['partner_id', 'producer_id', 'active_in']}
            count={translate('app.projects.count', { smart_count: total ?? 0 })}
            action={action}
            fields={
                <>
                    <MultiPicker<PartnerOption>
                        label={translate('resources.projects.fields.partners')}
                        options={partners}
                        column="partner_id"
                        name={(partner) => partner.name}
                        picture={(partner, size) => <PartnerLogo partner={partner} size={size} />}
                        detail={(partner) => partner.partner_types.map((type) => translate(`app.partner_type.${type}`)).join(' · ') || partner.city || undefined}
                        count={(count) => translate('app.projects.partner_count', { smart_count: count })}
                    />
                    <MultiPicker<ProducerOption>
                        label={translate('resources.projects.fields.producers')}
                        options={producers}
                        column="producer_id"
                        name={(producer) => producer.display_name}
                        picture={(producer, size) => <ProducerAvatar producer={producer} size={size} />}
                        detail={(producer) => producer.city ?? undefined}
                        count={(count) => translate('app.projects.producer_count', { smart_count: count })}
                    />
                    <TextField
                        select
                        size="small"
                        margin="none"
                        label={translate('app.projects.running_in')}
                        value={year ?? 'all'}
                        onChange={(event) => setFilters({ ...filterValues, active_in: event.target.value === 'all' ? undefined : event.target.value }, undefined)}
                        sx={{ width: { md: 200 }, flexShrink: 0 }}
                    >
                        <MenuItem value="all">{translate('app.projects.all_years')}</MenuItem>
                        {years.map((item) => (
                            <MenuItem key={item} value={String(item)}>
                                {item}
                            </MenuItem>
                        ))}
                    </TextField>
                </>
            }
            toggles={
                <ToggleChips
                    column="status"
                    values={PROJECT_STATUSES}
                    label={(status) => translate(`app.project_status.${status}`)}
                    color={(status) => PROJECT_STATUS_COLORS[status]}
                />
            }
        />
    );
};
