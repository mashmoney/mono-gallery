import { useEffect, useState } from 'react';

export default function AuthImage({ id, filename, token, alt, className }) {
  const [src, setSrc] = useState('');

  useEffect(() => {
    let url = '';
    fetch(`/api/images/${id}/file`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!blob) return;
        url = URL.createObjectURL(blob);
        setSrc(url);
      });

    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, filename, token]);

  if (!src) {
    return <div className={`bg-[#121236] ${className || ''}`} />;
  }

  return <img src={src} alt={alt} className={className || ''} />;
}
