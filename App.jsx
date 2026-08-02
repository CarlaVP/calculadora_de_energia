import { useState, useEffect } from 'react';
import { Plus, Trash2, Lightbulb } from 'lucide-react';

const COLORS = {
  paper: '#EFF1E8',
  paperCard: '#F8F9F3',
  ink: '#1B241F',
  inkSoft: '#4C5750',
  spark: '#4C5FD8',
  copper: '#A8622E',
  sage: '#4C7A5C',
  line: '#D8DBC9',
  danger: '#B24A32',
};

const DIAL_MAX = 500; // escala visual do medidor, em kWh/mês

function polarToCartesian(cx, cy, r, angleDeg) {
  const a = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}

function describeArc(cx, cy, r, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, endAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y}`;
}

function formatBRL(v) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function Odometer({ value }) {
  const digits = String(Math.round(value)).padStart(3, '0').split('');
  return (
    <div className="flex gap-1 justify-center">
      {digits.map((d, i) => (
        <div
          key={i}
          className="mono"
          style={{
            background: COLORS.ink,
            color: COLORS.paperCard,
            width: '2.3rem',
            height: '3rem',
            borderRadius: '0.35rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '1.75rem',
            fontWeight: 700,
            boxShadow: 'inset 0 -3px 0 rgba(255,255,255,0.08), inset 0 3px 6px rgba(0,0,0,0.35)',
          }}
        >
          {d}
        </div>
      ))}
    </div>
  );
}

export default function CalculadoraEnergia() {
  const [aparelhos, setAparelhos] = useState([]);
  const [tarifa, setTarifa] = useState('');
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);

  const [nome, setNome] = useState('');
  const [potencia, setPotencia] = useState('');
  const [horas, setHoras] = useState('');
  const [dias, setDias] = useState('30');
  const [erro, setErro] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('energia-config');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.aparelhos)) setAparelhos(parsed.aparelhos);
        if (typeof parsed.tarifa === 'string' || typeof parsed.tarifa === 'number') {
          setTarifa(String(parsed.tarifa));
        }
      }
    } catch (e) {
      // ainda não há dados salvos, tudo bem
    } finally {
      setLoading(false);
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem('energia-config', JSON.stringify({ aparelhos, tarifa }));
    } catch (e) {
      console.error('Erro ao salvar dados', e);
    }
  }, [aparelhos, tarifa, loaded]);

  const tarifaNum = parseFloat((tarifa || '').replace(',', '.')) || 0;

  const lista = aparelhos.map((a) => {
    const kwhDia = (a.potencia * a.horas) / 1000;
    const kwhMes = kwhDia * a.dias;
    const custoMes = kwhMes * tarifaNum;
    return { ...a, kwhDia, kwhMes, custoMes };
  });

  const totalKwhMes = lista.reduce((s, a) => s + a.kwhMes, 0);
  const totalCustoMes = lista.reduce((s, a) => s + a.custoMes, 0);

  const maiorConsumidor = lista.length
    ? lista.reduce((max, a) => (a.custoMes > max.custoMes ? a : max), lista[0])
    : null;

  const pct = Math.min(totalKwhMes / DIAL_MAX, 1);
  const needleAngle = -135 + pct * 270;

  function addAparelho() {
    setErro('');
    const p = parseFloat(potencia.replace(',', '.'));
    const h = parseFloat(horas.replace(',', '.'));
    const d = parseFloat(dias.replace(',', '.')) || 30;
    if (!nome.trim()) return setErro('Dê um nome para o aparelho.');
    if (!p || p <= 0) return setErro('Informe a potência em watts.');
    if (!h || h <= 0 || h > 24) return setErro('Horas por dia deve ser entre 0 e 24.');
    setAparelhos((prev) => [...prev, { id: uid(), nome: nome.trim(), potencia: p, horas: h, dias: d }]);
    setNome('');
    setPotencia('');
    setHoras('');
    setDias('30');
    setShowForm(false);
  }

  function removeAparelho(id) {
    setAparelhos((prev) => prev.filter((a) => a.id !== id));
  }

  function clearAll() {
    if (!confirmClear) {
      setConfirmClear(true);
      setTimeout(() => setConfirmClear(false), 3000);
      return;
    }
    setAparelhos([]);
    setConfirmClear(false);
  }

  const arcBg = describeArc(130, 128, 96, -135, 135);
  const arcFg = describeArc(130, 128, 96, -135, -135 + pct * 270);
  const endTicks = [0, DIAL_MAX];
  const minorTicks = [0.25, 0.5, 0.75];

  const fieldStyle = {
    background: 'transparent',
    border: 'none',
    borderBottom: `1.5px solid ${COLORS.line}`,
    color: COLORS.ink,
    padding: '0.5rem 0.1rem',
    fontSize: '0.9rem',
    width: '100%',
  };

  return (
    <div style={{ background: COLORS.paper, minHeight: '100vh' }} className="w-full flex justify-center px-4 py-10">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=IBM+Plex+Mono:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
        .display { font-family: 'Space Grotesk', ui-sans-serif, sans-serif; }
        .mono { font-family: 'IBM Plex Mono', ui-monospace, monospace; }
        .body-f { font-family: 'Inter', ui-sans-serif, sans-serif; }
        .needle { transition: transform 0.7s cubic-bezier(0.34, 1.56, 0.64, 1); }
        input { font-family: 'Inter', ui-sans-serif, sans-serif; }
        input::placeholder { color: #A2A896; }
        input:focus { outline: none; border-bottom-color: ${COLORS.spark} !important; }
        button:focus-visible { outline: 2px solid ${COLORS.spark}; outline-offset: 2px; }
      `}</style>

      <div className="w-full body-f" style={{ maxWidth: '26rem', color: COLORS.ink }}>
        {/* header */}
        <div className="mb-5">
          <div className="mono" style={{ color: COLORS.spark, fontSize: '0.7rem', letterSpacing: '0.18em', fontWeight: 600 }}>
            MEDIDOR · CONSUMO RESIDENCIAL
          </div>
          <h1 className="display" style={{ fontSize: '1.85rem', fontWeight: 700, marginTop: '0.3rem', lineHeight: 1.1 }}>
            Painel de energia
          </h1>
          <p style={{ color: COLORS.inkSoft, fontSize: '0.85rem', marginTop: '0.35rem', lineHeight: 1.5 }}>
            Cadastre os aparelhos de casa e veja quanto cada um pesa na conta de luz.
          </p>
        </div>

        {/* dial card */}
        <div
          style={{
            background: COLORS.paperCard,
            borderRadius: '1.5rem',
            border: `1px solid ${COLORS.line}`,
            boxShadow: '0 1px 2px rgba(27,36,32,0.04), 0 10px 24px rgba(27,36,32,0.06)',
          }}
          className="p-6 mb-4"
        >
          <svg viewBox="0 0 260 190" className="w-full" style={{ maxHeight: 190 }}>
            <path d={arcBg} fill="none" stroke={COLORS.line} strokeWidth="12" strokeLinecap="round" />
            <path d={arcFg} fill="none" stroke={COLORS.spark} strokeWidth="12" strokeLinecap="round" />
            {minorTicks.map((t, i) => {
              const angle = -135 + t * 270;
              const inner = polarToCartesian(130, 128, 84, angle);
              const outer = polarToCartesian(130, 128, 92, angle);
              return (
                <line key={i} x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} stroke={COLORS.paperCard} strokeWidth="2" />
              );
            })}
            {endTicks.map((v, i) => {
              const angle = -135 + (v / DIAL_MAX) * 270;
              const p = polarToCartesian(130, 128, 116, angle);
              return (
                <text key={i} x={p.x} y={p.y + 3} textAnchor="middle" fontSize="10" fill={COLORS.inkSoft} className="mono">
                  {v}
                </text>
              );
            })}
            <g className="needle" style={{ transform: `rotate(${needleAngle}deg)`, transformOrigin: '130px 128px' }}>
              <line x1="130" y1="128" x2="130" y2="50" stroke={COLORS.copper} strokeWidth="3" strokeLinecap="round" />
              <circle cx="130" cy="128" r="6" fill={COLORS.copper} />
            </g>
          </svg>

          <div className="mt-1">
            <Odometer value={totalKwhMes} />
            <div className="text-center mono" style={{ color: COLORS.inkSoft, fontSize: '0.7rem', letterSpacing: '0.15em', marginTop: '0.5rem' }}>
              kWh POR MÊS
            </div>
          </div>

          <div className="text-center mt-4" style={{ borderTop: `1px dashed ${COLORS.line}`, paddingTop: '1rem' }}>
            <span className="mono" style={{ color: COLORS.copper, fontSize: '1.6rem', fontWeight: 700 }}>
              {formatBRL(totalCustoMes)}
            </span>
            <div style={{ color: COLORS.inkSoft, fontSize: '0.78rem' }}>estimados por mês</div>
          </div>
        </div>

        {/* tarifa input */}
        <div
          style={{ background: COLORS.paperCard, borderRadius: '1.1rem', border: `1px solid ${COLORS.line}` }}
          className="px-4 py-3 mb-4 flex items-center justify-between gap-3"
        >
          <div>
            <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>Tarifa de energia</div>
            <div style={{ color: COLORS.inkSoft, fontSize: '0.72rem', lineHeight: 1.4, marginTop: '0.1rem' }}>
              Confira o valor exato na sua fatura — varia por distribuidora.
            </div>
          </div>
          <div className="flex items-baseline flex-shrink-0">
            <span className="mono" style={{ color: COLORS.inkSoft, fontSize: '0.85rem' }}>R$</span>
            <input
              inputMode="decimal"
              value={tarifa}
              onChange={(e) => setTarifa(e.target.value)}
              placeholder="0,75"
              className="mono"
              style={{ ...fieldStyle, width: '4rem', textAlign: 'right', marginLeft: '0.25rem' }}
            />
          </div>
        </div>

        {/* maior consumidor - dica de otimização */}
        {maiorConsumidor && tarifaNum > 0 && (
          <div
            style={{ background: 'rgba(76,95,216,0.06)', borderLeft: `3px solid ${COLORS.spark}`, borderRadius: '0.6rem' }}
            className="p-4 mb-4 flex gap-3"
          >
            <Lightbulb size={17} color={COLORS.spark} style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ fontSize: '0.82rem', lineHeight: 1.55 }}>
              <strong>{maiorConsumidor.nome}</strong> é seu maior gasto: {formatBRL(maiorConsumidor.custoMes)}/mês. Reduzir 1h de
              uso por dia economizaria{' '}
              <strong style={{ color: COLORS.sage }}>
                {formatBRL((maiorConsumidor.potencia / 1000) * maiorConsumidor.dias * tarifaNum)}
              </strong>{' '}
              por mês.
            </div>
          </div>
        )}

        {/* lista de aparelhos - estilo fatura */}
        <div className="mb-3">
          <div className="flex items-center justify-between mb-3" style={{ borderBottom: `1px solid ${COLORS.line}`, paddingBottom: '0.5rem' }}>
            <span className="mono" style={{ color: COLORS.spark, fontSize: '0.7rem', letterSpacing: '0.15em', fontWeight: 600 }}>
              APARELHOS
            </span>
            {aparelhos.length > 0 && (
              <button
                onClick={clearAll}
                style={{ color: confirmClear ? COLORS.danger : COLORS.inkSoft, fontSize: '0.72rem', background: 'none', border: 'none' }}
              >
                {confirmClear ? 'Toque de novo para confirmar' : 'Limpar tudo'}
              </button>
            )}
          </div>

          {loading ? (
            <div style={{ color: COLORS.inkSoft, fontSize: '0.85rem' }} className="py-6 text-center">
              Carregando...
            </div>
          ) : lista.length === 0 ? (
            <div style={{ color: COLORS.inkSoft, fontSize: '0.85rem' }} className="py-6 text-center">
              Nenhum aparelho ainda. Adicione o primeiro abaixo.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {lista.map((a) => (
                <div key={a.id}>
                  <div className="flex items-baseline gap-2">
                    <span style={{ fontWeight: 600, fontSize: '0.92rem', whiteSpace: 'nowrap' }}>{a.nome}</span>
                    <span style={{ flex: 1, borderBottom: `1px dotted ${COLORS.line}`, marginBottom: '5px' }} />
                    <span className="mono" style={{ color: COLORS.copper, fontWeight: 700, fontSize: '0.92rem', whiteSpace: 'nowrap' }}>
                      {formatBRL(a.custoMes)}
                    </span>
                    <button onClick={() => removeAparelho(a.id)} style={{ background: 'none', border: 'none', flexShrink: 0, padding: '0 0 0 0.15rem' }}>
                      <Trash2 size={14} color={COLORS.inkSoft} />
                    </button>
                  </div>
                  <div className="mono" style={{ color: COLORS.inkSoft, fontSize: '0.72rem', marginTop: '0.1rem' }}>
                    {a.potencia}W · {a.horas}h/dia · {a.kwhMes.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} kWh/mês
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* adicionar aparelho */}
        {!showForm ? (
          <button
            onClick={() => setShowForm(true)}
            style={{
              background: COLORS.ink,
              color: COLORS.paperCard,
              border: 'none',
              borderRadius: '0.7rem',
              padding: '0.75rem',
              fontSize: '0.88rem',
              fontWeight: 600,
              width: '100%',
            }}
            className="flex items-center justify-center gap-2 mt-2"
          >
            <Plus size={16} />
            Adicionar aparelho
          </button>
        ) : (
          <div
            style={{ background: COLORS.paperCard, borderRadius: '1.1rem', border: `1px solid ${COLORS.line}` }}
            className="p-4 mt-2"
          >
            <div style={{ fontSize: '0.85rem', fontWeight: 600 }} className="mb-3">
              Novo aparelho
            </div>
            <div className="flex flex-col gap-3">
              <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome (ex: Ar-condicionado)" style={fieldStyle} />
              <div className="flex gap-3">
                <input
                  inputMode="decimal"
                  value={potencia}
                  onChange={(e) => setPotencia(e.target.value)}
                  placeholder="Potência (W)"
                  style={fieldStyle}
                />
                <input inputMode="decimal" value={horas} onChange={(e) => setHoras(e.target.value)} placeholder="Horas/dia" style={fieldStyle} />
              </div>
              <div className="flex gap-2 items-center">
                <input
                  inputMode="decimal"
                  value={dias}
                  onChange={(e) => setDias(e.target.value)}
                  placeholder="Dias/mês"
                  style={{ ...fieldStyle, width: '4rem', flex: 'none' }}
                />
                <span style={{ color: COLORS.inkSoft, fontSize: '0.72rem' }}>dias por mês em uso (padrão 30)</span>
              </div>
              {erro && <div style={{ color: COLORS.danger, fontSize: '0.78rem' }}>{erro}</div>}
              <div className="flex gap-2 mt-1">
                <button
                  onClick={() => {
                    setShowForm(false);
                    setErro('');
                  }}
                  style={{ background: 'none', border: `1px solid ${COLORS.line}`, borderRadius: '0.6rem', padding: '0.65rem', fontSize: '0.85rem', flex: 1, color: COLORS.inkSoft }}
                >
                  Cancelar
                </button>
                <button
                  onClick={addAparelho}
                  style={{ background: COLORS.spark, color: COLORS.paperCard, border: 'none', borderRadius: '0.6rem', padding: '0.65rem', fontSize: '0.85rem', fontWeight: 700, flex: 2 }}
                >
                  Adicionar
                </button>
              </div>
            </div>
          </div>
        )}

        <div style={{ color: COLORS.inkSoft, fontSize: '0.68rem' }} className="text-center mt-7 leading-relaxed">
          Estimativas com base no que você informar. Valores da fatura real podem variar por impostos e bandeiras tarifárias.
        </div>
      </div>
    </div>
  );
}
