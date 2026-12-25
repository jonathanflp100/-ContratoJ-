import {
  ArrowLeft,
  Fingerprint,
  Lock,
  MessageCircle,
  QrCode,
  Scale,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react';
import type { Locale } from '../types';

interface ValidityScreenProps {
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  onBack: () => void;
  onVerify: () => void;
}

const COPY = {
  'pt-BR': {
    back: 'Voltar',
    title: 'Por que os contratos assinados no ContratoJá são válidos',
    intro:
      'Um contrato assinado aqui não é "só uma foto da assinatura". Cada assinatura vem com um conjunto de provas registradas pelo servidor, que mostram quem assinou, quando assinou e que o documento não foi alterado depois.',
    lawTitle: 'O que diz a lei',
    law: [
      {
        country: 'Brasil',
        text: 'A Medida Provisória 2.200-2/2001 (art. 10, § 2º) reconhece documentos assinados eletronicamente por outros meios além do certificado digital, desde que as partes aceitem esse meio de assinatura. O Código de Processo Civil (art. 784, § 4º) também admite contratos assinados eletronicamente como título executivo sem precisar de testemunhas, quando a integridade é conferida pelo provedor da assinatura.',
      },
      {
        country: 'Paraguai',
        text: 'A Ley N° 6.822/2021 (que substituiu a Ley 4.017/2010) regula a firma electrónica e o documento electrónico e reconhece seu valor jurídico.',
      },
    ],
    proofTitle: 'As provas guardadas em cada assinatura',
    proofs: [
      {
        icon: 'whatsapp',
        title: 'Link único no WhatsApp de cada pessoa',
        text: 'Cada parte recebe um link secreto, só dela, no próprio número de WhatsApp. Sem esse link ninguém assina no lugar dela.',
      },
      {
        icon: 'fingerprint',
        title: 'Identificação de quem assinou',
        text: 'Nome completo, CPF ou Cédula, assinatura desenhada no celular e, quando a empresa exige, uma selfie segurando o documento.',
      },
      {
        icon: 'lock',
        title: 'Registro técnico pelo servidor',
        text: 'Data e hora oficiais do servidor (não do celular), fuso horário, endereço IP, navegador e tipo de aparelho, e o aceite "Li e concordo" de cada parte.',
      },
      {
        icon: 'hash',
        title: 'Código SHA-256: a "impressão digital" do contrato',
        text: 'Quando todos assinam, o sistema calcula um código único do texto e das assinaturas. Se uma vírgula for mudada depois, o código não bate mais. Depois de selado, o contrato fica travado e não pode ser editado.',
      },
      {
        icon: 'qr',
        title: 'Verificação pública por QR code',
        text: 'O PDF final traz um comprovante com os dados de cada assinatura e um QR code. Qualquer pessoa (juiz, cartório, banco) pode conferir na página de verificação se o documento é autêntico.',
      },
      {
        icon: 'vault',
        title: 'Cofre de contratos',
        text: 'Contrato, comprovante e linha do tempo (enviado, visualizado, assinado) ficam guardados no cofre da empresa, prontos para apresentar se houver qualquer contestação.',
      },
    ],
    limitsTitle: 'Quando ainda é preciso cartório',
    limits:
      'Atos que a lei exige por escritura pública ou registro continuam precisando do cartório — por exemplo, a escritura definitiva de compra e venda de imóvel. Contratos particulares como locação, prestação de serviços, compra e venda de bens móveis, promessa/compromisso de compra e venda, recibos e propostas podem ser assinados eletronicamente.',
    tipTitle: 'Dica para deixar o contrato ainda mais forte',
    tip: 'Inclua no seu modelo uma cláusula dizendo que as partes concordam em assinar o contrato eletronicamente e reconhecem essa forma de assinatura como válida.',
    disclaimer:
      'Este texto é informativo e não substitui a orientação de um advogado. Em caso de dúvida sobre um contrato específico, consulte seu advogado.',
    verify: 'Verificar um documento',
  },
  'es-PY': {
    back: 'Volver',
    title: 'Por qué los contratos firmados en ContratoJá son válidos',
    intro:
      'Un contrato firmado aquí no es "solo una foto de la firma". Cada firma viene con un conjunto de pruebas registradas por el servidor, que muestran quién firmó, cuándo firmó y que el documento no fue alterado después.',
    lawTitle: 'Qué dice la ley',
    law: [
      {
        country: 'Paraguay',
        text: 'La Ley N° 6.822/2021 (que reemplazó a la Ley 4.017/2010) regula la firma electrónica y el documento electrónico y reconoce su valor jurídico.',
      },
      {
        country: 'Brasil',
        text: 'La Medida Provisoria 2.200-2/2001 (art. 10, § 2º) reconoce documentos firmados electrónicamente por medios distintos al certificado digital, siempre que las partes acepten ese medio de firma.',
      },
    ],
    proofTitle: 'Las pruebas guardadas en cada firma',
    proofs: [
      {
        icon: 'whatsapp',
        title: 'Enlace único en el WhatsApp de cada persona',
        text: 'Cada parte recibe un enlace secreto, solo suyo, en su propio número de WhatsApp. Sin ese enlace nadie firma en su lugar.',
      },
      {
        icon: 'fingerprint',
        title: 'Identificación de quien firmó',
        text: 'Nombre completo, Cédula, firma dibujada en el celular y, cuando la empresa lo exige, una selfie sosteniendo el documento.',
      },
      {
        icon: 'lock',
        title: 'Registro técnico del servidor',
        text: 'Fecha y hora oficiales del servidor (no del celular), huso horario, dirección IP, navegador y tipo de dispositivo, y la aceptación "Leí y acepto" de cada parte.',
      },
      {
        icon: 'hash',
        title: 'Código SHA-256: la "huella digital" del contrato',
        text: 'Cuando todos firman, el sistema calcula un código único del texto y las firmas. Si se cambia una coma después, el código ya no coincide. Una vez sellado, el contrato queda bloqueado.',
      },
      {
        icon: 'qr',
        title: 'Verificación pública por código QR',
        text: 'El PDF final trae un comprobante con los datos de cada firma y un código QR. Cualquier persona puede verificar en la página de verificación si el documento es auténtico.',
      },
      {
        icon: 'vault',
        title: 'Bóveda de contratos',
        text: 'Contrato, comprobante y línea de tiempo (enviado, visto, firmado) quedan guardados en la bóveda de la empresa.',
      },
    ],
    limitsTitle: 'Cuándo todavía hace falta escribanía',
    limits:
      'Los actos que la ley exige por escritura pública o registro siguen necesitando la escribanía — por ejemplo, la escritura de compraventa de un inmueble. Contratos privados como alquiler, servicios, compraventa de bienes muebles, boletos de compraventa, recibos y propuestas pueden firmarse electrónicamente.',
    tipTitle: 'Consejo para que el contrato sea aún más sólido',
    tip: 'Incluí en tu modelo una cláusula donde las partes aceptan firmar electrónicamente y reconocen esa forma de firma como válida.',
    disclaimer:
      'Este texto es informativo y no reemplaza el asesoramiento de un abogado. Ante dudas sobre un contrato específico, consultá a tu abogado.',
    verify: 'Verificar un documento',
  },
};

function ProofIcon({ name }: { name: string }) {
  const cls = 'h-5 w-5 text-emerald-700';
  if (name === 'whatsapp') return <MessageCircle className={cls} />;
  if (name === 'fingerprint') return <Fingerprint className={cls} />;
  if (name === 'lock') return <Lock className={cls} />;
  if (name === 'qr') return <QrCode className={cls} />;
  if (name === 'vault') return <ShieldCheck className={cls} />;
  return <span className="font-mono text-xs font-bold text-emerald-700">#</span>;
}

export function ValidityScreen({ locale, onLocaleChange, onBack, onVerify }: ValidityScreenProps) {
  const c = COPY[locale === 'es-PY' ? 'es-PY' : 'pt-BR'];

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 hover:text-navy-900 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            {c.back}
          </button>
          <div className="inline-flex p-1 bg-slate-100 rounded-lg text-xs font-semibold">
            {(['pt-BR', 'es-PY'] as Locale[]).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => onLocaleChange(l)}
                className={`px-2.5 py-1 rounded-md cursor-pointer ${
                  locale === l ? 'bg-white text-navy-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {l === 'pt-BR' ? 'PT' : 'ES'}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-8">
        <section className="space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-3 py-1">
            <ShieldCheck className="h-3.5 w-3.5" /> ContratoJá
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-navy-900 tracking-tight">{c.title}</h1>
          <p className="text-slate-700 leading-relaxed">{c.intro}</p>
        </section>

        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-navy-900">
            <Scale className="h-5 w-5 text-navy-900" /> {c.lawTitle}
          </h2>
          {c.law.map((l) => (
            <div key={l.country} className="space-y-1">
              <p className="text-sm font-semibold text-slate-900">{l.country}</p>
              <p className="text-sm text-slate-700 leading-relaxed">{l.text}</p>
            </div>
          ))}
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-navy-900">{c.proofTitle}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {c.proofs.map((p) => (
              <div key={p.title} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
                <div className="h-9 w-9 rounded-xl bg-emerald-50 flex items-center justify-center">
                  <ProofIcon name={p.icon} />
                </div>
                <h3 className="text-sm font-semibold text-navy-900">{p.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{p.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-2">
          <h2 className="flex items-center gap-2 text-base font-semibold text-amber-900">
            <TriangleAlert className="h-5 w-5" /> {c.limitsTitle}
          </h2>
          <p className="text-sm text-amber-900 leading-relaxed">{c.limits}</p>
        </section>

        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
          <h2 className="text-base font-semibold text-navy-900">{c.tipTitle}</h2>
          <p className="text-sm text-slate-700 leading-relaxed">{c.tip}</p>
        </section>

        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <p className="text-xs text-slate-500 max-w-md">{c.disclaimer}</p>
          <button
            type="button"
            onClick={onVerify}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <QrCode className="h-4 w-4" /> {c.verify}
          </button>
        </div>
      </main>
    </div>
  );
}
