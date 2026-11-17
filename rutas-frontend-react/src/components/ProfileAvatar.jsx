import { useState } from 'react';
import { isHttpImageUrl, normalizeImageUrls } from '../utils/imageUrls';

export default function ProfileAvatar({ profile }) {
  const image = normalizeImageUrls(profile?.url_image).find(isHttpImageUrl);
  const [failedImage, setFailedImage] = useState(null);
  const initials = [profile?.name, profile?.lastName]
    .map((part) => part?.trim().charAt(0) || '')
    .join('').toLocaleUpperCase('es-ES') || profile?.username?.slice(0, 2).toLocaleUpperCase('es-ES') || 'WA';

  return <span className="profile-avatar" aria-hidden="true">
    {image && image !== failedImage
      ? <img key={image} src={image} alt="" width="36" height="36" decoding="async" onError={() => setFailedImage(image)} />
      : <span>{initials}</span>}
  </span>;
}
