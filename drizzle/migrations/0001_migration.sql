CREATE POLICY "own worksheets select" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'worksheets' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "own worksheets insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'worksheets' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "own worksheets delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'worksheets' AND (storage.foldername(name))[1] = (select auth.uid())::text);