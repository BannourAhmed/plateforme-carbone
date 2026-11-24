import type { ReactNode } from 'react';
import { MenuItem, TextField, useMediaQuery, type Theme } from '@mui/material';
import { useGetList, useListContext, useTranslate, type RaRecord } from 'react-admin';
import { ChipDivider, FilterBar, MultiPicker, ToggleChip, ToggleChips } from '../common/FilterBar';
import { PARTNER_STATUS_COLORS, PARTNER_STATUSES, PARTNER_TYPE_EMOJI, PARTNER_TYPES, type PartnerType, type ProjectStatus } from '../domain';
import { Emoji, ProjectBadge } from '../producers/ProducerFilters';

// The partners list's filters, all in sight above the cards: words (name,
// reference, city, contact…), the projects they take part in, and how the
// cards are sorted; then their status, those in no project yet, and what they
// do. Projects are matched through project_partners (LINKED_FILTERS in the
// data provider); "in no project" is a derived filter there. On a phone the
// types fold away with the pickers, as a picker of their own.

type ProjectOption = RaRecord & { name: string; code: string | null; status: ProjectStatus };
type TypeOption = { id: PartnerType; name: string };

const SORTS = [
    { key: 'name_asc', field: 'name', order: 'ASC' },
    { key: 'name_desc', field: 'name', order: 'DESC' },
    { key: 'newest', field: 'created_at', order: 'DESC' },
    { key: 'updated', field: 'updated_at', order: 'DESC' },
] as const;

/** Amber: a partner in no project is one to bring in. */
const NO_PROJECT_COLOR = '#eda100';

export const PartnerFilterBar = ({ action }: { action?: ReactNode }) => {
    const translate = useTranslate();
    const phone = useMediaQuery((theme: Theme) => theme.breakpoints.down('md'));
    const { filterValues, setFilters, sort, setSort, total } = useListContext();
    const { data: projects = [] } = useGetList<ProjectOption>('projects', {
        pagination: { page: 1, perPage: 500 },
        sort: { field: 'name', order: 'ASC' },
    });
    const sortKey = SORTS.find((item) => item.field === sort.field && item.order === sort.order)?.key ?? 'name_asc';
    const withoutProject = Boolean(filterValues.without_project);
    const typeLabel = (type: PartnerType) => translate(`app.partner_type.${type}`);
    const types: TypeOption[] = PARTNER_TYPES.map((type) => ({ id: type, name: typeLabel(type) }));

    return (
        <FilterBar
            placeholder={translate('app.partners.search')}
            folded={phone ? ['project_id', 'partner_types'] : ['project_id']}
            count={translate('app.partners.count', { smart_count: total ?? 0 })}
            action={action}
            fields={
                <>
                    <MultiPicker<ProjectOption>
                        label={translate('app.menu.projects')}
                        options={projects}
                        column="project_id"
                        name={(project) => project.name}
                        picture={(_project, size) => <ProjectBadge size={size} />}
                        detail={(project) => [project.code, translate(`app.project_status.${project.status}`)].filter(Boolean).join(' · ')}
                        count={(count) => translate('app.projects.count', { smart_count: count })}
                        width={220}
                    />
                    {phone && (
                        <MultiPicker<TypeOption>
                            label={translate('resources.partners.fields.partner_types')}
                            options={types}
                            column="partner_types@ov"
                            name={(type) => type.name}
                            picture={(type, size) => <Emoji emoji={PARTNER_TYPE_EMOJI[type.id]} size={size} />}
                            count={(count) => translate('app.partners.type_count', { smart_count: count })}
                        />
                    )}
                    <TextField
                        select
                        size="small"
                        margin="none"
                        label={translate('app.partners.sort')}
                        value={sortKey}
                        onChange={(event) => {
                            const picked = SORTS.find((item) => item.key === event.target.value);
                            if (picked) setSort({ field: picked.field, order: picked.order });
                        }}
                        sx={{ width: { md: 190 }, flexShrink: 0 }}
                    >
                        {SORTS.map((item) => (
                            <MenuItem key={item.key} value={item.key}>
                                {translate(`app.partners.sorts.${item.key}`)}
                            </MenuItem>
                        ))}
                    </TextField>
                </>
            }
            toggles={
                <>
                    <ToggleChips
                        column="status"
                        values={PARTNER_STATUSES}
                        label={(status) => translate(`app.partner_status.${status}`)}
                        color={(status) => PARTNER_STATUS_COLORS[status]}
                    />
                    <ToggleChip
                        label={translate('app.partners.without_project')}
                        color={NO_PROJECT_COLOR}
                        on={withoutProject}
                        onClick={() => setFilters({ ...filterValues, without_project: withoutProject ? undefined : true }, undefined)}
                    />
                    {!phone && (
                        <>
                            <ChipDivider />
                            <ToggleChips
                                column="partner_types@ov"
                                values={PARTNER_TYPES}
                                label={(type) => `${PARTNER_TYPE_EMOJI[type]} ${typeLabel(type)}`}
                                dot={false}
                            />
                        </>
                    )}
                </>
            }
        />
    );
};
