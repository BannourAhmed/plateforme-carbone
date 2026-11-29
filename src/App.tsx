import { Suspense, lazy, useEffect, useMemo, type ReactNode } from 'react';
import { Admin, CustomRoutes, LinearProgress, Resource } from 'react-admin';
import { Route } from 'react-router-dom';
import { useMailLinkLanding } from './auth/mailLink';
import { ResetPasswordPage } from './auth/ResetPasswordPage';
import { Dashboard } from './dashboard/Dashboard';
import { DocumentList, DocumentShow } from './documents';
import { EstimateShow } from './estimates';
import { ExternalPartyCreate, ExternalPartyList, ExternalPartyShow } from './externalParties';
import { FarmCreate, FarmList, FarmShow } from './farms';
import { i18nProvider } from './i18n/i18nProvider';
import { DocumentsIcon, ExternalPartiesIcon, FarmsIcon, PartnersIcon, ProducersIcon, ProjectsIcon, TeamIcon } from './icons';
import { AppLayout } from './layout/AppLayout';
import { LoginPage } from './login/LoginPage';
import { MemberCreate, MemberEdit, MemberList } from './members';
import { PartnerCreate, PartnerList, PartnerShow } from './partners';
import { ProducerCreate, ProducerList, ProducerShow } from './producers';
import { PortalDocumentsPage, PortalFarmPage, PortalPreview, PortalProjectPage } from './portal';
import { ProjectCreate, ProjectList, ProjectShow } from './projects';
import { isPartnerUser } from './providers/access';
import { authProvider } from './providers/authProvider';
import { dataProvider } from './providers/dataProvider';
import { buildTheme } from './theme';
import { PALETTES } from './themes/palettes';
import { useThemeName } from './themes/themeChoice';

// The calendar (react-big-calendar, date-fns), the calculator and the photo
// gallery load on first visit, not with the rest of the app.
const CalendarPage = lazy(() => import('./calendar/CalendarPage').then((module) => ({ default: module.CalendarPage })));
const CalculatorPage = lazy(() => import('./calculator/CalculatorPage').then((module) => ({ default: module.CalculatorPage })));
const PhotosPage = lazy(() => import('./photos/PhotosPage').then((module) => ({ default: module.PhotosPage })));
const SettingsPage = lazy(() => import('./settings/SettingsPage').then((module) => ({ default: module.SettingsPage })));
const GuidePage = lazy(() => import('./guide/GuidePage').then((module) => ({ default: module.GuidePage })));
const TrackingPage = lazy(() => import('./tracking/TrackingPage').then((module) => ({ default: module.TrackingPage })));
const PortalCalendarPage = lazy(() => import('./portal/PortalCalendar').then((module) => ({ default: module.PortalCalendarPage })));
const Loading = ({ children }: { children: ReactNode }) => <Suspense fallback={<LinearProgress />}>{children}</Suspense>;

// Profiles are edited in place (the pencil on each section): producers, farms
// and documents have no edit page. The theme is the one picked on this device
// (Paramètres > Préférences); react-admin's own light/dark switch is not used.
// Partner users get the partner portal's pages only (src/portal); the team's
// resources and pages are not even routed for them.
export const App = () => {
    // A "forgot password" e-mail opens the app: take it to the reset page.
    useMailLinkLanding();
    const themeName = useThemeName();
    const theme = useMemo(() => buildTheme(themeName), [themeName]);
    useEffect(() => {
        // The browser's own bar (phones, installed app) matches the app bar.
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', PALETTES[themeName].appBar);
    }, [themeName]);
    return (
        <Admin
            title="Plateforme Carbone"
            dataProvider={dataProvider}
            authProvider={authProvider}
            i18nProvider={i18nProvider}
            theme={theme}
            darkTheme={null}
            layout={AppLayout}
            loginPage={LoginPage}
            dashboard={Dashboard}
            requireAuth
            disableTelemetry
        >
            {/* Reached from the e-mail, before anyone is signed in. */}
            <CustomRoutes noLayout>
                <Route path="/reset-password" element={<ResetPasswordPage />} />
            </CustomRoutes>
            {(permissions: string[]) =>
                isPartnerUser(permissions) ? (
                    // Partner users: their portal (the overview is its home page), nothing of the team's.
                    <CustomRoutes>
                        <Route path="/projects/:projectId" element={<PortalProjectPage />} />
                        <Route path="/farms/:farmId" element={<PortalFarmPage />} />
                        <Route path="/documents" element={<PortalDocumentsPage />} />
                        <Route path="/calendar" element={<Loading><PortalCalendarPage /></Loading>} />
                        <Route path="/settings" element={<Loading><SettingsPage /></Loading>} />
                    </CustomRoutes>
                ) : (
                    <>
                        <Resource
                            name="producers"
                            list={ProducerList}
                            create={ProducerCreate}
                            show={ProducerShow}
                            icon={ProducersIcon}
                            recordRepresentation="display_name"
                        />
                        <Resource name="farms" list={FarmList} create={FarmCreate} show={FarmShow} icon={FarmsIcon} recordRepresentation="name" />
                        <Resource name="projects" list={ProjectList} create={ProjectCreate} show={ProjectShow} icon={ProjectsIcon} recordRepresentation="name" />
                        <Resource name="partners" list={PartnerList} create={PartnerCreate} show={PartnerShow} icon={PartnersIcon} recordRepresentation="name" />
                        {/* The outside organizations that are not partners (auditors, laboratories…): their own table. */}
                        <Resource
                            name="external_parties"
                            list={ExternalPartyList}
                            create={ExternalPartyCreate}
                            show={ExternalPartyShow}
                            icon={ExternalPartiesIcon}
                            recordRepresentation="name"
                        />
                        <Resource name="documents" list={DocumentList} show={DocumentShow} icon={DocumentsIcon} recordRepresentation="title" />
                        <Resource
                            name="memberships"
                            list={MemberList}
                            create={MemberCreate}
                            edit={MemberEdit}
                            icon={TeamIcon}
                            options={{ label: 'app.members.menu' }}
                        />
                        <Resource name="livestock_inventories" />
                        <Resource name="farm_inputs" />
                        <Resource name="document_versions" />
                        <Resource name="emission_estimates" show={EstimateShow} recordRepresentation={(estimate) => String(estimate.year)} />
                        <Resource name="emission_factor_sets" recordRepresentation="name" />
                        <Resource name="profiles" recordRepresentation={(profile) => profile.full_name || profile.email} />
                        <Resource name="producer_assignments" />
                        <Resource name="producer_contacts" recordRepresentation="full_name" />
                        <Resource name="audit_log" />
                        <Resource name="calendar_events" recordRepresentation="title" />
                        <Resource name="notifications" />
                        <Resource name="project_partners" />
                        <Resource name="project_farms" />
                        <Resource name="farm_transfers" />
                        <Resource name="practices" recordRepresentation={(practice) => `${practice.code} · ${practice.name}`} />
                        <Resource name="partner_types" recordRepresentation="name" />
                        <Resource name="client_types" recordRepresentation="name" />
                        <Resource name="event_types" recordRepresentation="name" />
                        <Resource name="document_categories" recordRepresentation="name" />
                        <Resource name="farm_practices" />
                        <Resource name="farm_practice_years" />
                        <Resource name="farm_practice_notes" />
                        <Resource name="farm_carbon_assessments" />
                        <Resource name="document_shares" />
                        <CustomRoutes>
                            <Route path="/calendar" element={<Loading><CalendarPage /></Loading>} />
                            <Route path="/calculator" element={<Loading><CalculatorPage /></Loading>} />
                            <Route path="/photos" element={<Loading><PhotosPage /></Loading>} />
                            <Route path="/settings" element={<Loading><SettingsPage /></Loading>} />
                            <Route path="/guide" element={<Loading><GuidePage /></Loading>} />
                            <Route path="/tracking" element={<Loading><TrackingPage /></Loading>} />
                            {/* A partner's portal as its users see it (partners.manage). */}
                            <Route path="/partners/:partnerId/portal/*" element={<PortalPreview />} />
                        </CustomRoutes>
                    </>
                )
            }
        </Admin>
    );
};
