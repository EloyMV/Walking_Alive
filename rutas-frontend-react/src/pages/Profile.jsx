import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import useProfile from '../hooks/useProfile';
import Brand from '../components/Brand';
import ErrorState from '../components/ErrorState';
import ImageGalleryField from '../components/ImageGalleryField';
import { isHttpImageUrl, normalizeImageUrls } from '../utils/imageUrls';

const profileSchema = z.object({
  name: z.string().trim().min(1, 'Introduce tu nombre.').max(150),
  lastName: z.string().trim().min(1, 'Introduce tus apellidos.').max(150),
  username: z.preprocess((value) => value === '' ? undefined : value, z.string().trim().min(3, 'Mínimo 3 caracteres.').max(50).toLowerCase().regex(/^[a-z0-9_.-]+$/, 'Usa letras, números, puntos, guiones o guion bajo.').optional()),
  email: z.string().trim().email('Introduce un correo válido.').max(150).toLowerCase(),
  phone: z.string().trim().max(30).transform((value) => value || null),
  url_image: z.array(z.string().trim().refine(isHttpImageUrl, 'Introduce una URL HTTP o HTTPS válida.'))
});
const formValues = (profile) => ({ name: profile.name, lastName: profile.lastName, username: profile.username || '', email: profile.email, phone: profile.phone || '', url_image: normalizeImageUrls(profile.url_image) });

export default function Profile() {
  const { profile, saving, error, saved, saveProfile } = useProfile();
  const { register, control, handleSubmit, reset, formState: { errors } } = useForm({ resolver: zodResolver(profileSchema), defaultValues: formValues(profile) });
  async function submit(data) {
    const updated = await saveProfile(data);
    if (updated) reset(formValues(updated));
  }
  return <section className="profile-page">
    <div className="profile-brand"><Brand /></div>
    <div className="page-header compact"><div><p className="eyebrow">TU ESPACIO EN WALKINGALIVE</p><h1>Mi perfil</h1><p className="muted">Mantén al día tus datos y tus imágenes.</p></div><span className="relation-badge">{profile.roleId?.name}</span></div>
    <form className="card form-card" noValidate onSubmit={handleSubmit(submit)}>
      {error && <ErrorState message={error} />}
      {saved && <p className="profile-success" role="status">Tu perfil se ha guardado correctamente.</p>}
      <fieldset className="profile-fields" disabled={saving}>
        <div className="form-grid">
          {[['name', 'Nombre', 'text', 'given-name'], ['lastName', 'Apellidos', 'text', 'family-name'], ['username', 'Nombre de usuario', 'text', 'username'], ['email', 'Correo electrónico', 'email', 'email'], ['phone', 'Teléfono', 'tel', 'tel']].map(([key, label, type, autoComplete]) => <label key={key} htmlFor={`profile-${key}`}><span>{label}</span><input id={`profile-${key}`} type={type} autoComplete={autoComplete} maxLength={key === 'phone' ? 30 : key === 'username' ? 50 : 150} aria-invalid={Boolean(errors[key])} {...register(key)} />{errors[key] && <small className="field-error">{errors[key].message}</small>}</label>)}
          <Controller name="url_image" control={control} render={({ field }) => <ImageGalleryField allowCoverSelection value={field.value} onChange={field.onChange} disabled={saving} error={errors.url_image?.message} label="Mis imágenes" />} />
        </div>
      </fieldset>
      {profile.createdAt && <p className="muted profile-created">Miembro desde el {new Date(profile.createdAt).toLocaleDateString('es-ES', { dateStyle: 'long' })}</p>}
      <div className="form-actions"><button className="button" disabled={saving}>{saving ? 'Guardando…' : 'Guardar mi perfil'}</button></div>
    </form>
  </section>;
}
