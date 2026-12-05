import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { Award, CheckCircle2, Download, Search, ShieldX } from 'lucide-react';
import { resultsApi } from '@/api/results.api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { downloadBlob, extractApiError, formatDate } from '@/lib/utils';
import type { CertificateVerificationResponse } from '@/types/result.types';
import { PublicFooter, PublicHeader } from '@/components/layouts/PublicShell';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardBody } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { SeoHead } from '@/components/seo/SeoHead';

export function VerifyCertificatePage() {
  const { code: routeCode } = useParams<{ code: string }>();
  const { isAuthenticated } = useAuth();
  const toast = useToast();
  const [code, setCode] = useState(routeCode ?? '');
  const [result, setResult] = useState<CertificateVerificationResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const verifyMutation = useMutation({
    mutationFn: (certCode: string) => resultsApi.verifyCertificate(certCode.trim()),
    onSuccess: (data) => {
      setResult(data);
      setErrorMsg(null);
    },
    onError: (err) => {
      setResult(null);
      setErrorMsg(extractApiError(err, 'Invalid or unrecognized certificate code.').message);
    },
  });

  useEffect(() => {
    if (routeCode) {
      verifyMutation.mutate(routeCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeCode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    verifyMutation.mutate(code);
  };

  const handleDownload = async (certId: string) => {
    try {
      const blob = await resultsApi.downloadCertificate(certId);
      downloadBlob(blob, `Certificate_${certId}.pdf`);
    } catch (err) {
      toast.error('Download failed', extractApiError(err).message);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 dark:bg-slate-950">
      <SeoHead
        title="Verify Digital Certificate | ExamSolution"
        description="Verify the authenticity of any official ExamSolution credential using its unique 10-character verification code."
        canonicalPath="/verify-certificate"
      />
      <PublicHeader />
      <main className="mx-auto w-full max-w-xl flex-1 px-3 py-8 sm:px-6 sm:py-12">
        <Card>
          <CardBody className="p-4 sm:p-8">
            <div className="mb-6 flex items-start gap-3 sm:items-center">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                <Award className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg font-bold text-slate-900 sm:text-xl dark:text-white">
                  Verify Certificate Authenticity
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Enter the unique 10-character verification code printed on the credential.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
              <Input
                placeholder="e.g. A1B2C3D4E5"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                leftIcon={<Search className="h-4 w-4" />}
              />
              <Button
                type="submit"
                isLoading={verifyMutation.isPending}
                className="w-full shrink-0 sm:w-auto"
              >
                Verify Code
              </Button>
            </form>

            {errorMsg && (
              <div className="mt-6 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
                <ShieldX className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold">Verification Failed</p>
                  <p className="mt-0.5 break-words text-xs">{errorMsg}</p>
                </div>
              </div>
            )}

            {result?.valid && result.certificate && (
              <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:p-5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-5 w-5 shrink-0" />
                    <span className="text-sm font-bold">Valid Authentic Credential</span>
                  </div>
                  <Badge variant="success">{result.certificate.verificationCode}</Badge>
                </div>

                <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                  <div className="min-w-0">
                    <dt className="text-slate-500 dark:text-slate-400">Certificate ID</dt>
                    <dd className="mt-0.5 break-all font-mono font-semibold text-slate-900 dark:text-white">
                      {result.certificate.id}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Issued On</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                      {formatDate(result.certificate.issuedAt, true)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Credential Status</dt>
                    <dd className="mt-0.5 font-semibold text-emerald-700 dark:text-emerald-300">
                      Authentic & Active
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-slate-500 dark:text-slate-400">Exam ID</dt>
                    <dd className="mt-0.5 break-all font-mono font-semibold text-slate-900 dark:text-white">
                      {result.certificate.examId}
                    </dd>
                  </div>
                </dl>

                {isAuthenticated && (
                  <div className="mt-4">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDownload(result.certificate!.id)}
                      leftIcon={<Download className="h-3.5 w-3.5" />}
                    >
                      Download Certificate PDF
                    </Button>
                  </div>
                )}
              </div>
            )}
          </CardBody>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}
