update storage.buckets
  set allowed_mime_types = array[
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/tiff',
    'video/mp4',
    'video/quicktime',
    'audio/mpeg',
    'audio/mp4'
  ],
  file_size_limit = 10485760
  where id = 'evidence';
