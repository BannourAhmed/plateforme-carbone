import { CheckboxGroupInput, SelectInput, TextInput, email, maxLength, required } from 'react-admin';
import { FormGrid } from '../common/SectionCard';
import { COUNTRIES, PARTNER_STATUSES, PARTNER_TYPES, choices } from '../domain';

export const PartnerIdentityInputs = () => (
    <>
        <FormGrid>
            <TextInput source="name" validate={[required(), maxLength(200)]} />
            <TextInput source="legal_name" validate={maxLength(200)} />
        </FormGrid>
        <CheckboxGroupInput
            source="partner_types"
            choices={choices(PARTNER_TYPES, 'app.partner_type')}
            sx={{ mt: 0, '& .MuiFormGroup-root': { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } } }}
        />
        <FormGrid columns={3}>
            <SelectInput source="status" choices={choices(PARTNER_STATUSES, 'app.partner_status')} validate={required()} />
            <TextInput source="reference" validate={maxLength(50)} />
            <TextInput source="business_number" validate={maxLength(50)} />
        </FormGrid>
    </>
);

export const PartnerContactPersonInputs = () => (
    <>
        <FormGrid>
            <TextInput source="contact_name" validate={maxLength(200)} />
            <TextInput source="contact_title" validate={maxLength(200)} />
        </FormGrid>
        <FormGrid>
            <TextInput source="contact_email" type="email" validate={[email(), maxLength(254)]} />
            <TextInput source="contact_phone" validate={maxLength(40)} />
        </FormGrid>
    </>
);

export const PartnerCoordinatesInputs = () => (
    <>
        <TextInput source="website" validate={maxLength(300)} placeholder="www.exemple.ca" />
        <FormGrid>
            <TextInput source="email" type="email" validate={[email(), maxLength(254)]} />
            <TextInput source="phone" validate={maxLength(40)} />
        </FormGrid>
    </>
);

export const PartnerAddressInputs = () => (
    <>
        <TextInput source="address_line1" validate={maxLength(200)} />
        <TextInput source="address_line2" validate={maxLength(200)} />
        <FormGrid>
            <TextInput source="city" validate={maxLength(100)} />
            <TextInput source="region" validate={maxLength(100)} />
        </FormGrid>
        <FormGrid>
            <TextInput source="postal_code" validate={maxLength(20)} />
            <SelectInput source="country_code" choices={choices(COUNTRIES, 'app.country')} validate={required()} />
        </FormGrid>
    </>
);

export const PartnerAboutInputs = () => <TextInput source="description" multiline minRows={4} validate={maxLength(5000)} />;

export const PartnerNotesInputs = () => <TextInput source="notes" multiline minRows={3} validate={maxLength(5000)} />;

/** "sollio.ag" → "https://sollio.ag": people type addresses without the scheme. */
export const websiteHref = (website: string) => (/^https?:\/\//i.test(website) ? website : `https://${website}`);
