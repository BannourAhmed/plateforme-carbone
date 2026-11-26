import { Pagination, useTranslate } from 'react-admin';
import { ListPage } from '../common/ListPage';
import { SectionCard } from '../common/SectionCard';
import { DocumentsIcon } from '../icons';
import { DocumentFilterBar } from './DocumentFilterBar';
import { DocumentsView } from './DocumentsGrid';

/** Every document the user can see, across producers. */
export const DocumentList = () => {
    const translate = useTranslate();
    return (
        <ListPage
            sort={{ field: 'created_at', order: 'DESC' }}
            perPage={25}
            actions={false}
            component="div"
            pagination={false}
            title="app.menu.documents"
        >
            <SectionCard title="app.documents.library" icon={<DocumentsIcon />} subtitle={translate('app.documents.library_hint')}>
                <DocumentFilterBar showProducer />
                <DocumentsView showProducer showFarm />
                <Pagination rowsPerPageOptions={[25, 50, 100]} />
            </SectionCard>
        </ListPage>
    );
};
