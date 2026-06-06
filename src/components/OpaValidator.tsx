import React, { useState, useEffect } from "react";
import { 
  Shield, 
  ShieldAlert, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  Play, 
  FileCode, 
  Sparkles, 
  Copy, 
  Clipboard, 
  RefreshCw, 
  FileText, 
  Lightbulb, 
  HelpCircle, 
  Info,
  ExternalLink,
  ChevronRight,
  Code,
  Plus,
  Trash2,
  Edit,
  Save,
  X,
  Settings,
  Flame,
  Check,
  CheckSquare
} from "lucide-react";
import * as yaml from "js-yaml";
import { 
  evaluateOpaPolicy, 
  REGO_PRESETS, 
  MOCK_OPA_CONTRACTS, 
  ValidationReport,
  ValidationViolation
} from "../lib/rego-engine";
import { cn } from "../lib/utils";

interface PolicyRule {
  id: string;
  name: string;
  description: string;
  regoCode: string;
  enabled: boolean;
  category: "security" | "standards" | "naming";
}

const INITIAL_RULES: PolicyRule[] = [
  {
    id: "https_enforce",
    name: "HTTPS Protocol Enforcement",
    description: "Require secure HTTPS protocols for all servers defined in the document.",
    regoCode: `deny["HTTPS is mandatory for all server URLs to guard data transit"] {
    some i
    server := input.servers[i]
    not startswith(server.url, "https://")
}`,
    enabled: true,
    category: "security"
  },
  {
    id: "query_credential_leak",
    name: "Credential Parameter Leak Prevention",
    description: "Blocks credentials like token, secret, api_key, auth, etc from leaking in query parameters.",
    regoCode: `deny["Sensitive authorization tokens/keys must not pass through URL query parameters"] {
    some path, method
    param := input.paths[path][method].parameters[_]
    param.in == "query"
    regex_match("(?i)(api_key|token|auth|secret|password)", param.name)
}`,
    enabled: true,
    category: "security"
  },
  {
    id: "mandatory_description",
    name: "Explanatory Documentation Depth",
    description: "Mandates that every endpoint has a description field to enrich OpenAPI output.",
    regoCode: `deny["Every operation must contain an explanatory 'description' field"] {
    some path, method
    op := input.paths[path][method]
    not op.description
}`,
    enabled: true,
    category: "standards"
  },
  {
    id: "require_operation_id",
    name: "Operation Identifier Check",
    description: "Enforces non-empty operationId attributes on paths to support automated SDK builders.",
    regoCode: `deny["Path action is missing 'operationId' identifier"] {
    some path, method
    op := input.paths[path][method]
    not op.operationId
}`,
    enabled: true,
    category: "naming"
  },
  {
    id: "lowercase_segments",
    name: "Lowercase URI Resource Convention",
    description: "Blocks uppercase segments in paths to avoid casing issues on different servers.",
    regoCode: `deny["API resource segment paths must be fully lowercase"] {
    some path
    regex_match("[A-Z]", path)
}`,
    enabled: true,
    category: "naming"
  },
  {
    id: "schema_components_descriptions",
    name: "Mandatory Component Schema Comments",
    description: "Requires descriptions inside structured component schemas so object models are well-documented.",
    regoCode: `deny["Schema components require descriptions to feed compiler engines"] {
    some name
    schema := input.components.schemas[name]
    not schema.description
}`,
    enabled: false,
    category: "standards"
  },
  {
    id: "write_ops_security",
    name: "Write Actions Security Protection",
    description: "Enforces defined security protocols (like OAuth2) on mutable POST, PUT, DELETE operations.",
    regoCode: `deny["All write endpoints (POST/PUT/DELETE) require a non-empty security scheme"] {
    some path, method
    regex_match("(post|put|delete|patch)", method)
    op := input.paths[path][method]
    not op.security
    not input.security
}`,
    enabled: false,
    category: "security"
  }
];

interface OpaValidatorProps {
  onBackToHome: () => void;
}

export const OpaValidator: React.FC<OpaValidatorProps> = ({ onBackToHome }) => {
  const [oasInput, setOasInput] = useState<string>(MOCK_OPA_CONTRACTS.faulty.yaml);
  const [rules, setRules] = useState<PolicyRule[]>(INITIAL_RULES);
  const [regoPolicy, setRegoPolicy] = useState<string>("");
  
  const [activePreset, setActivePreset] = useState<string>("custom");
  const [report, setReport] = useState<ValidationReport | null>(null);
  const [isEvaluating, setIsEvaluating] = useState<boolean>(false);
  const [activeConsoleTab, setActiveConsoleTab] = useState<'violations' | 'logs' | 'explanation'>('violations');
  const [copiedOas, setCopiedOas] = useState<boolean>(false);
  const [copiedRego, setCopiedRego] = useState<boolean>(false);
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  
  // Custom Dynamic Rule Builder states
  const [editingRule, setEditingRule] = useState<PolicyRule | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState<boolean>(false);
  const [activeEditorTab, setActiveEditorTab] = useState<'board' | 'raw'>('board');

  // Staged Confirms & Inline Error Messages
  const [ruleIdToConfirmDelete, setRuleIdToConfirmDelete] = useState<string | null>(null);
  const [resetToFactoryConfirm, setResetToFactoryConfirm] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [oasFormatError, setOasFormatError] = useState<string | null>(null);

  // Reactively assemble full combined REGO policy script whenever rules change
  useEffect(() => {
    const activeRules = rules.filter(r => r.enabled);
    const combinedRegoCode = `package play

# Dynamic rule triggers built inside the OPA Guardian panel
# Active rules count: ${activeRules.length}

${activeRules.map(r => `# Category: ${r.category.toUpperCase()} | Policy: ${r.name}\n${r.regoCode}`).join("\n\n")}
`;
    setRegoPolicy(combinedRegoCode);
  }, [rules]);

  const [evalTriggerCount, setEvalTriggerCount] = useState<number>(0);

  // Clean, race-condition-free evaluation trigger on changes
  useEffect(() => {
    setIsEvaluating(true);
    const timer = setTimeout(() => {
      const res = evaluateOpaPolicy(oasInput, regoPolicy, rules);
      setReport(res);
      setIsEvaluating(false);

      // Generate context-aware intelligence tips
      const tips: string[] = [];
      if (res.violationsFound > 0) {
        const hasHttps = res.violations.some(v => v.ruleId === "verify_https" || v.ruleId === "https_enforce");
        const hasOpId = res.violations.some(v => v.ruleId === "require_op_id" || v.ruleId === "require_operation_id");
        const hasDesc = res.violations.some(v => v.ruleId === "require_description" || v.ruleId === "mandatory_description");
        const hasQuery = res.violations.some(v => v.ruleId === "query_auth" || v.ruleId === "query_credential_leak");

        if (hasHttps) tips.push("Tip: Altere os endereços de servidores para usar 'https://' seguro a fim de corrigir a violação de transporte.");
        if (hasOpId) tips.push("Tip: Adicione o campo 'operationId' em minúsculas (ex: camelCase) no endpoint de checkout.");
        if (hasDesc) tips.push("Tip: Insira descrições nos componentes de Paths e endpoints para atender a regras de documentação.");
        if (hasQuery) tips.push("Tip: Remova parâmetros sensíveis como 'api_key' ou tokens de autenticação da URL (Query parameters).");
      } else {
        tips.push("Sucesso! O seu contrato está em conformidade perfeita com todas as políticas regulatórias de REGO ativadas.");
      }
      setAiSuggestions(tips);
    }, 200);

    return () => clearTimeout(timer);
  }, [oasInput, regoPolicy, evalTriggerCount]);

  const runEvaluation = () => {
    setEvalTriggerCount(c => c + 1);
  };

  const loadContractPreset = (key: 'faulty' | 'secure') => {
    setOasInput(MOCK_OPA_CONTRACTS[key].yaml);
  };

  const handleToggleRule = (id: string) => {
    setRules(prev => prev.map(r => r.id === id ? { ...r, enabled: !r.enabled } : r));
    setActivePreset("custom");
  };

  const handleDeleteRule = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (ruleIdToConfirmDelete === id) {
      setRules(prev => prev.filter(r => r.id !== id));
      setActivePreset("custom");
      if (editingRule?.id === id) {
        setEditingRule(null);
      }
      setRuleIdToConfirmDelete(null);
    } else {
      setRuleIdToConfirmDelete(id);
      setTimeout(() => {
        setRuleIdToConfirmDelete(curr => curr === id ? null : curr);
      }, 4000);
    }
  };

  const handleEditRuleClick = (rule: PolicyRule, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingRule({ ...rule });
    setIsCreatingNew(false);
    setFormError(null);
  };

  const handleSaveRule = () => {
    if (!editingRule) return;
    if (!editingRule.name.trim()) {
      setFormError("Por favor, informe o nome para a regra.");
      return;
    }
    if (!editingRule.regoCode.trim()) {
      setFormError("A instrução de REGO não pode ser vazia.");
      return;
    }

    if (isCreatingNew) {
      setRules(prev => [...prev, { ...editingRule, id: editingRule.id || "custom_" + Date.now() }]);
    } else {
      setRules(prev => prev.map(r => r.id === editingRule.id ? editingRule : r));
    }

    setEditingRule(null);
    setIsCreatingNew(false);
    setActivePreset("custom");
    setFormError(null);
  };

  const handleAddNewRule = () => {
    const newRuleShell: PolicyRule = {
      id: "rule_" + Date.now(),
      name: "Parâmetro De Depreciação Proibido",
      description: "Impede o deploy de endpoints que contenham a flag de deprecado ou obsoleto no path.",
      regoCode: `deny["O endereço da rota de API não pode carregar termos 'deprecated' na URI"] {
    some path
    input.paths[path]
    contains(path, "deprecated")
}`,
      enabled: true,
      category: "naming"
    };

    setEditingRule(newRuleShell);
    setIsCreatingNew(true);
    setFormError(null);
  };

  // Restore Default factory policies
  const handleResetToFactory = () => {
    if (resetToFactoryConfirm) {
      setRules(INITIAL_RULES);
      setEditingRule(null);
      setActivePreset("custom");
      setResetToFactoryConfirm(false);
    } else {
      setResetToFactoryConfirm(true);
      setTimeout(() => {
        setResetToFactoryConfirm(false);
      }, 4000);
    }
  };

  const copyToClipboard = (text: string, isOas: boolean) => {
    navigator.clipboard.writeText(text);
    if (isOas) {
      setCopiedOas(true);
      setTimeout(() => setCopiedOas(false), 2000);
    } else {
      setCopiedRego(true);
      setTimeout(() => setCopiedRego(false), 2000);
    }
  };

  const handleFormatOas = () => {
    try {
      const obj = yaml.load(oasInput);
      const formatted = yaml.dump(obj, { indent: 2, lineWidth: -1 });
      setOasInput(formatted);
      setOasFormatError(null);
    } catch (e: any) {
      setOasFormatError("Erro de sintaxe");
      setTimeout(() => setOasFormatError(null), 3000);
    }
  };

  // Compliance score grade 
  const complianceScore = report 
    ? report.rulesChecked > 0 
      ? Math.round((report.passedCount / report.rulesChecked) * 100) 
      : 100 
    : 0;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-300 font-sans flex flex-col selection:bg-blue-600/30">
      
      {/* Upper Unified Dashboard Header */}
      <div className="h-14 border-b border-slate-800 bg-slate-900/60 backdrop-blur-md flex items-center justify-between px-6 shrink-0">
        <div className="flex items-center gap-3">
          <button 
            onClick={onBackToHome}
            className="text-[10px] uppercase font-bold text-slate-400 hover:text-white flex items-center gap-1.5 transition-all bg-slate-800/80 py-1.5 px-3 rounded border border-slate-700/50 cursor-pointer hover:bg-slate-700 hover:border-slate-600"
          >
            ← Painel Principal
          </button>
          <div className="w-px h-5 bg-slate-800" />
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-500" />
            <h2 className="text-xs font-black text-slate-100 uppercase tracking-widest font-mono">Dynamic OPA Guardian</h2>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5 px-2 py-0.5 bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded font-mono text-[9px] uppercase font-bold tracking-wider">
            SANDBOX: INTERATIVO
          </div>
          <button 
            onClick={runEvaluation}
            disabled={isEvaluating}
            className="flex items-center gap-1.5 px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[10px] font-bold uppercase tracking-widest active:scale-95 transition-all disabled:opacity-50 shadow-md shadow-emerald-500/20 cursor-pointer"
          >
            {isEvaluating ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
            Avaliar Contrato
          </button>
        </div>
      </div>

      {/* Main Studio Console Content Areas */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 p-5 overflow-hidden h-[calc(100vh-56px)] min-h-0">
        
        {/* LEFT CODE BOX Spec (5 cols) */}
        <div className="lg:col-span-5 flex flex-col gap-3 h-full min-h-0">
          <div className="flex justify-between items-center px-1 shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Configure OpenAPI Contract</span>
              <span className="text-[9px] px-1 bg-slate-850 rounded font-mono text-slate-400">spec.yaml</span>
            </div>
            
            <div className="flex gap-2">
              <button 
                onClick={() => loadContractPreset('faulty')}
                className={cn(
                  "text-[9px] font-mono uppercase px-2 py-0.5 rounded transition-colors border cursor-pointer",
                  oasInput.includes("PetStore") 
                    ? "bg-rose-500/10 text-rose-400 border-rose-500/30" 
                    : "text-slate-500 hover:text-slate-300 border-transparent"
                )}
              >
                Com Erros
              </button>
              <button 
                onClick={() => loadContractPreset('secure')}
                className={cn(
                  "text-[9px] font-mono uppercase px-2 py-0.5 rounded transition-colors border cursor-pointer",
                  oasInput.includes("Ledger") 
                    ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" 
                    : "text-slate-500 hover:text-slate-300 border-transparent"
                )}
              >
                Legado Seguro
              </button>
            </div>
          </div>

          <div className="flex-1 bg-slate-900/40 border border-slate-800 rounded-xl overflow-hidden flex flex-col relative">
            <div className="h-9 bg-slate-900 border-b border-slate-800 px-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-[10px] font-mono text-slate-300 font-bold tracking-wider">OAS Spec Document</span>
              </div>

              <div className="flex gap-2.5 items-center">
                {oasFormatError ? (
                  <span className="text-[9px] font-bold text-rose-400 animate-pulse uppercase leading-normal">
                    {oasFormatError}
                  </span>
                ) : (
                  <button 
                    onClick={handleFormatOas}
                    className="text-[9px] font-bold text-slate-400 hover:text-white flex items-center gap-1 transition-colors uppercase cursor-pointer"
                  >
                    Formatar
                  </button>
                )}
                <div className="w-px h-3 bg-slate-800" />
                <button 
                  onClick={() => copyToClipboard(oasInput, true)}
                  className="text-[9px] font-bold text-slate-400 hover:text-white flex items-center gap-1 transition-colors uppercase cursor-pointer"
                >
                  <Clipboard className="w-3 h-3" /> {copiedOas ? "Copiado!" : "Copiar"}
                </button>
              </div>
            </div>

            <div className="flex-1 relative flex text-[11px] font-mono leading-relaxed h-full">
              <div className="w-10 bg-slate-905 border-r border-slate-800/80 text-right pr-2 text-slate-600 select-none py-4 text-[10px] overflow-hidden shrink-0">
                {Array.from({ length: oasInput.split("\n").length }).map((_, i) => (
                  <div key={i} className="h-[18px]">{i + 1}</div>
                ))}
              </div>
              <textarea
                value={oasInput}
                onChange={(e) => setOasInput(e.target.value)}
                className="flex-1 bg-transparent p-4 outline-none border-none text-slate-300 resize-none font-mono text-[11px] h-full focus:ring-0 overflow-y-auto placeholder:text-slate-700 scrollbar-thin scrollbar-thumb-slate-800"
                placeholder="# Cole ou modifique o contrato de API OpenAPI em YAML/JSON aqui..."
                spellCheck="false"
              />
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: DYNAMIC OPA POLICY MANAGER & COMPILER LOGS */}
        <div className="lg:col-span-7 flex flex-col gap-4 h-full min-h-0">
          
          {/* Top Panel: Dynamic Rules Board vs Live Raw Compiled Rego Visualizer */}
          <div className="flex-1 flex flex-col min-h-0 gap-3">
            <div className="flex justify-between items-center px-1 shrink-0">
              <div className="flex items-center gap-3">
                <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Políticas OPA Ativas</span>
                <span className="text-[9px] px-1.5 py-0.5 bg-indigo-500/10 text-indigo-400 border border-indigo-500/25 rounded font-mono">
                  {rules.length} Regras
                </span>
              </div>
              
              {/* Switching View tabs */}
              <div className="flex items-center gap-1.5 bg-slate-900 p-0.5 rounded border border-slate-800">
                <button
                  onClick={() => {
                    setActiveEditorTab('board');
                    setEditingRule(null);
                  }}
                  className={cn(
                    "text-[9px] font-bold px-2.5 py-1 rounded uppercase transition-all tracking-tight cursor-pointer",
                    activeEditorTab === 'board' 
                      ? "bg-slate-800 text-white border border-slate-700/50" 
                      : "text-slate-500 hover:text-slate-300"
                  )}
                >
                  Gerenciar Painel
                </button>
                <button
                  onClick={() => {
                    setActiveEditorTab('raw');
                    setEditingRule(null);
                  }}
                  className={cn(
                    "text-[9px] font-bold px-2.5 py-1 rounded uppercase transition-all tracking-tight cursor-pointer",
                    activeEditorTab === 'raw' 
                      ? "bg-slate-800 text-white border border-slate-700/50" 
                      : "text-slate-500 hover:text-slate-300"
                  )}
                >
                  Ver Código REGO Gerado
                </button>
              </div>
            </div>

            {/* If 'board' Tab Selected */}
            {activeEditorTab === 'board' ? (
              <div className="flex-1 bg-slate-900/40 border border-slate-800 rounded-xl overflow-hidden flex flex-col lg:flex-row min-h-0">
                
                {/* Rules List (Left side of pane) */}
                <div className="flex-1 flex flex-col border-r border-slate-800 min-h-0 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-800">
                  <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between sticky top-0 z-10 shrink-0">
                    <span className="text-[10px] font-black uppercase text-slate-300 tracking-wider">Suas Diretrizes OPA</span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleResetToFactory}
                        className={cn(
                          "text-[9px] font-mono px-2 py-0.5 rounded border cursor-pointer uppercase font-bold transition-all",
                          resetToFactoryConfirm 
                            ? "bg-rose-700/80 text-white border-rose-600 animate-pulse" 
                            : "text-slate-500 hover:text-slate-300 bg-slate-950 border-slate-800"
                        )}
                      >
                        {resetToFactoryConfirm ? "Confirmar Reset?" : "Resetar Padrão"}
                      </button>
                      <button
                        onClick={handleAddNewRule}
                        className="text-[9px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1 uppercase font-bold bg-emerald-900/20 px-2 py-0.5 rounded border border-emerald-500/25 cursor-pointer hover:bg-emerald-900/30 transition-all"
                      >
                        <Plus className="w-3 h-3" /> Nova Regra
                      </button>
                    </div>
                  </div>

                  <div className="p-4 space-y-3">
                    {rules.length === 0 ? (
                      <div className="p-8 text-center space-y-2 border border-dashed border-slate-800 rounded-lg">
                        <Shield className="w-8 h-8 text-slate-700 mx-auto animate-pulse" />
                        <p className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">Nenhuma política cadastrada</p>
                        <p className="text-[10px] text-slate-600 italic">Clique em '+ Nova Regra' para criar sua regra de compliance personalizada!</p>
                      </div>
                    ) : (
                      rules.map((rule) => (
                        <div 
                          key={rule.id}
                          className={cn(
                            "p-3 rounded-lg border transition-all cursor-pointer",
                            rule.enabled 
                              ? "bg-slate-900/70 border-slate-800 hover:border-indigo-500/50 shadow-sm" 
                              : "bg-slate-950/20 border-slate-900/60 opacity-60 hover:opacity-100 hover:border-slate-800"
                          )}
                          onClick={(e) => handleEditRuleClick(rule, e)}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-2.5 min-w-0" onClick={(e) => e.stopPropagation()}>
                              {/* Simple slider toggle indicator */}
                              <button 
                                onClick={() => handleToggleRule(rule.id)}
                                className={cn(
                                  "w-7 h-4 rounded-full transition-all relative mt-1 cursor-pointer shrink-0",
                                  rule.enabled ? "bg-indigo-600" : "bg-slate-800"
                                )}
                              >
                                <div className={cn(
                                  "w-3.5 h-3.5 bg-white rounded-full top-0.5 absolute shadow-inner transition-all",
                                  rule.enabled ? "left-3" : "left-0.5"
                                )} />
                              </button>
                              
                              <div className="min-w-0">
                                <span className={cn(
                                  "text-[10.5px] font-bold block leading-relaxed uppercase tracking-normal",
                                  rule.enabled ? "text-slate-200" : "text-slate-500"
                                )}>
                                  {rule.name}
                                </span>
                                <span className="text-[9px] text-slate-500 line-clamp-2 mt-0.5 leading-relaxed">
                                  {rule.description}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0 ml-1">
                              {/* Badge category */}
                              <span className={cn(
                                "text-[7.5px] uppercase font-mono px-1 py-0.5 rounded font-black tracking-tight",
                                rule.category === 'security' && "bg-rose-500/10 text-rose-400 border border-rose-500/20",
                                rule.category === 'standards' && "bg-amber-500/10 text-amber-500 border border-amber-500/20",
                                rule.category === 'naming' && "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20"
                              )}>
                                {rule.category}
                              </span>

                              {ruleIdToConfirmDelete === rule.id ? (
                                <button 
                                  onClick={(e) => handleDeleteRule(rule.id, e)}
                                  className="px-2 py-0.5 text-[8.5px] font-mono font-bold uppercase rounded bg-rose-600 hover:bg-rose-500 text-white transition-all cursor-pointer animate-pulse shrink-0"
                                  title="Confirmar exclusão"
                                >
                                  Excluir?
                                </button>
                              ) : (
                                <button 
                                  onClick={(e) => handleDeleteRule(rule.id, e)}
                                  className="w-6 h-6 rounded hover:bg-rose-950/30 hover:text-rose-400 flex items-center justify-center text-slate-600 transition-colors cursor-pointer"
                                  title="Deletar Regra"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Inline Editing Form sidebar (Right side of pane) */}
                <div className="w-full lg:w-72 bg-slate-900 border-t lg:border-t-0 lg:border-l border-slate-800 flex flex-col min-h-0">
                  {editingRule ? (
                    <div className="p-4 flex flex-col h-full min-h-0 space-y-4 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-800">
                      <div className="flex justify-between items-center border-b border-slate-800 pb-2.5">
                        <span className="text-[10px] font-black uppercase text-indigo-400 tracking-wider">
                          {isCreatingNew ? "Criar Política" : "Editar Política"}
                        </span>
                        <button 
                          onClick={() => setEditingRule(null)}
                          className="text-slate-500 hover:text-white cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Name input */}
                      <div className="space-y-1">
                        <label className="text-[8.5px] font-mono uppercase text-slate-500 tracking-widest font-black">Nome da Regra</label>
                        <input
                          type="text"
                          value={editingRule.name}
                          onChange={(e) => setEditingRule(prev => prev ? { ...prev, name: e.target.value } : null)}
                          className="w-full bg-slate-950 border border-slate-800 text-[10.5px] p-2 rounded focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                          placeholder="Ex: Enforcement de Tags"
                        />
                      </div>

                      {/* Description input */}
                      <div className="space-y-1">
                        <label className="text-[8.5px] font-mono uppercase text-slate-500 tracking-widest font-black">Descrição / Propósito</label>
                        <textarea
                          rows={2}
                          value={editingRule.description}
                          onChange={(e) => setEditingRule(prev => prev ? { ...prev, description: e.target.value } : null)}
                          className="w-full bg-slate-950 border border-slate-800 text-[10px] p-2 rounded focus:ring-1 focus:ring-indigo-500 focus:outline-none resize-none"
                          placeholder="O que esta validação evita?"
                        />
                      </div>

                      {/* Category select dropdown */}
                      <div className="space-y-1">
                        <label className="text-[8.5px] font-mono uppercase text-slate-500 tracking-widest font-black">Categoria</label>
                        <select
                          value={editingRule.category}
                          onChange={(e) => setEditingRule(prev => prev ? { ...prev, category: e.target.value as any } : null)}
                          className="w-full bg-slate-950 border border-slate-800 text-[9.5px] px-2 py-1.5 rounded focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                        >
                          <option value="security">🛡️ Security (Segurança)</option>
                          <option value="standards">📊 Standards (Padrões / Doc)</option>
                          <option value="naming">🔡 Naming (Convenções de Nomenclatura)</option>
                        </select>
                      </div>

                      {/* Rego Assertion Editor */}
                      <div className="space-y-1 flex-1 flex flex-col min-h-[160px]">
                        <div className="flex justify-between items-center">
                          <label className="text-[8.5px] font-mono uppercase text-slate-500 tracking-widest font-black">Código REGO (deny clause)</label>
                          <span className="text-[8.5px] font-mono text-indigo-400">play package</span>
                        </div>
                        <textarea
                          value={editingRule.regoCode}
                          onChange={(e) => setEditingRule(prev => prev ? { ...prev, regoCode: e.target.value } : null)}
                          className="w-full flex-1 bg-slate-950 border border-slate-800 font-mono text-[9.5px] p-2 rounded focus:ring-1 focus:ring-indigo-500 focus:outline-none resize-none leading-relaxed h-[180px]"
                          placeholder={`deny["Sua mensagem de erro se a regra falhar"] {\n  # Regra lógica aqui...\n}`}
                          spellCheck="false"
                        />
                      </div>

                      {/* Save panel buttons */}
                      <div className="pt-2">
                        {formError && (
                          <div className="mb-2 p-2 bg-rose-500/10 border border-rose-500/15 text-rose-400 font-medium text-[9px] rounded flex items-center gap-1.5 animate-pulse">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>{formError}</span>
                          </div>
                        )}
                        <button
                          onClick={handleSaveRule}
                          className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded text-[10px] font-extrabold uppercase tracking-widest transition-all cursor-pointer shadow-md flex items-center justify-center gap-1"
                        >
                          <Save className="w-3.5 h-3.5" /> Salvar Regra
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 text-center h-full flex flex-col items-center justify-center text-slate-500 space-y-3">
                      <div className="w-10 h-10 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400">
                        <Settings className="w-4 h-4 animate-spin" style={{ animationDuration: '6s' }} />
                      </div>
                      <div className="space-y-1 max-w-[180px] mx-auto">
                        <p className="text-[10px] font-bold uppercase text-slate-400 tracking-wide">Configurar Regras</p>
                        <p className="text-[9px] text-slate-600 italic">Escolha uma regra do painel para editar seus termos em REGO ou clique no toggle para ativá-la/desativá-la.</p>
                      </div>
                    </div>
                  )}
                </div>

              </div>
            ) : (
              // If 'raw' Tab Selected: View compiled generated code block
              <div className="flex-1 bg-slate-900/40 border border-slate-800 rounded-xl overflow-hidden flex flex-col relative min-h-0">
                <div className="h-9 bg-slate-900 border-b border-slate-800 px-4 flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-1.5">
                    <Code className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
                    <span className="text-[10px] font-mono text-slate-300 font-bold tracking-wider">Compiled Output Spec</span>
                  </div>

                  <button 
                    onClick={() => copyToClipboard(regoPolicy, false)}
                    className="text-[9px] font-bold text-slate-400 hover:text-white flex items-center gap-1 transition-colors uppercase cursor-pointer"
                  >
                    <Clipboard className="w-3 h-3" /> {copiedRego ? "Copiado!" : "Copiar"}
                  </button>
                </div>

                <div className="flex-1 relative flex text-[11px] font-mono leading-relaxed h-full">
                  <div className="w-10 bg-slate-905 border-r border-slate-800/80 text-right pr-2 text-slate-600 select-none py-4 text-[10px] overflow-hidden shrink-0">
                    {Array.from({ length: regoPolicy.split("\n").length }).map((_, i) => (
                      <div key={i} className="h-[18px]">{i + 1}</div>
                    ))}
                  </div>
                  <textarea
                    value={regoPolicy}
                    readOnly
                    className="flex-1 bg-transparent p-4 outline-none border-none text-slate-400 font-mono text-[11px] h-full resize-none focus:ring-0 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-800"
                    placeholder="# Ative as diretrizes no painel para gerar os blocos de validação..."
                    spellCheck="false"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Bottom Panel: Terminal-like Evaluation Engine output */}
          <div className="h-64 bg-slate-900/40 border border-slate-800 rounded-xl flex flex-col overflow-hidden shrink-0">
            <div className="h-10 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-4 shrink-0">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1">
                  <div className={cn(
                    "w-2 h-2 rounded-full",
                    report?.success ? "bg-emerald-500 animate-pulse" : "bg-rose-500 animate-bounce"
                  )} />
                  <span className="text-[10px] font-black uppercase text-slate-300 tracking-wider">Relatório de Compliance</span>
                </div>
                <div className="w-px h-4 bg-slate-800" />
                <div className="flex gap-1">
                  <button 
                    onClick={() => setActiveConsoleTab('violations')}
                    className={cn(
                      "px-2.5 py-0.5 text-[9px] font-bold uppercase rounded cursor-pointer",
                      activeConsoleTab === 'violations' ? "bg-slate-850 text-emerald-400 border border-slate-700/50" : "text-slate-500 hover:text-slate-300"
                    )}
                  >
                    Violações ({report?.violationsFound || 0})
                  </button>
                  <button 
                    onClick={() => setActiveConsoleTab('logs')}
                    className={cn(
                      "px-2.5 py-0.5 text-[9px] font-bold uppercase rounded cursor-pointer",
                      activeConsoleTab === 'logs' ? "bg-slate-850 text-indigo-400 border border-slate-700/50" : "text-slate-500 hover:text-slate-300"
                    )}
                  >
                    Logs da Engine
                  </button>
                  <button 
                    onClick={() => setActiveConsoleTab('explanation')}
                    className={cn(
                      "px-2.5 py-0.5 text-[9px] font-bold uppercase rounded cursor-pointer",
                      activeConsoleTab === 'explanation' ? "bg-slate-850 text-indigo-400 border border-slate-700/50" : "text-slate-500 hover:text-slate-300"
                    )}
                  >
                    Explicador de Políticas
                  </button>
                </div>
              </div>

              {/* Progress dynamic gauge bar */}
              {report && (
                <div className="flex items-center gap-3">
                  <span className="text-[10px] font-bold text-slate-550 uppercase">Score:</span>
                  <div className="h-2 w-16 bg-slate-800 rounded overflow-hidden">
                    <div 
                      className={cn(
                        "h-full rounded transition-all duration-300",
                        complianceScore >= 80 ? "bg-emerald-500" : complianceScore >= 40 ? "bg-amber-500" : "bg-rose-500"
                      )} 
                      style={{ width: `${complianceScore}%` }}
                    />
                  </div>
                  <span className={cn(
                    "text-[10px] font-extrabold font-mono",
                    complianceScore >= 80 ? "text-emerald-400" : complianceScore >= 40 ? "text-amber-400" : "text-rose-400"
                  )}>
                    {complianceScore}% PASS
                  </span>
                </div>
              )}
            </div>

            {/* Console Details container */}
            <div className="flex-1 overflow-y-auto p-4 font-mono text-[10px] bg-slate-950/40 scrollbar-thin scrollbar-thumb-slate-800">
              {activeConsoleTab === 'violations' && (
                <div className="space-y-2">
                  {report && report.violations.length === 0 ? (
                    <div className="p-8 flex flex-col items-center justify-center text-center space-y-2">
                      <div className="w-10 h-10 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-400 border border-emerald-500/20">
                        <CheckCircle2 className="w-5 h-5 animate-pulse" />
                      </div>
                      <div className="space-y-1">
                        <p className="font-bold text-[11px] text-emerald-300 uppercase tracking-wide">Sucesso! OPA Atendido com Êxito.</p>
                        <p className="text-[9px] text-slate-500 italic">O documento OpenAPI passou sem nenhuma quebra de barreira regulatória.</p>
                      </div>
                    </div>
                  ) : (
                    report?.violations.map((v, i) => (
                      <div 
                        key={i} 
                        className={cn(
                          "p-2.5 rounded-lg border flex flex-col gap-1 transition-all hover:bg-slate-900/50",
                          v.severity === 'error' 
                            ? "bg-rose-950/20 border-rose-900/40 text-rose-400" 
                            : "bg-amber-950/15 border-amber-900/40 text-amber-300"
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[9px]">
                            {v.severity === 'error' ? (
                              <ShieldAlert className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                            ) : (
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            )}
                            <span>{v.ruleName}</span>
                          </div>
                          {v.path && (
                            <span className="text-[8px] bg-slate-900 px-1.5 py-0.5 rounded text-slate-500 uppercase tracking-tighter">
                              {v.path}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] font-sans font-medium leading-relaxed mt-0.5 text-slate-300 font-medium">
                          {v.message}
                        </p>
                        {v.location && (
                          <div className="text-[9px] text-slate-500 font-mono italic mt-1 bg-black/20 p-1 rounded inline-block w-fit">
                            Bloco Identificador: {v.location}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeConsoleTab === 'logs' && (
                <div className="space-y-1 text-slate-400 leading-normal font-mono select-text">
                  <div className="py-0.5 text-slate-500 italic flex items-center gap-1.5 border-b border-slate-900 pb-1 mb-1">
                    <span>Engine log console: compilando deny clauses...</span>
                  </div>
                  {report?.engineLogs.map((log, i) => {
                    const isSuccess = log.includes("Successfully") || log.includes("Passed");
                    const isError = log.includes("Failed") || log.includes("Syntax Error");
                    return (
                      <div 
                        key={i} 
                        className={cn(
                          "py-0.5 flex items-start gap-1.5",
                          isSuccess && "text-emerald-400",
                          isError && "text-rose-400",
                          !isSuccess && !isError && "text-slate-400"
                        )}
                      >
                        <span className="text-slate-600 select-none">&gt;&gt;</span>
                        <span>{log}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              {activeConsoleTab === 'explanation' && (
                <div className="space-y-3 font-sans text-slate-300 text-[11px] leading-relaxed">
                  <div className="flex items-start gap-2 bg-slate-900/60 p-3 rounded-lg border border-slate-800">
                    <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-bold text-[10px] uppercase text-blue-400 tracking-wider mb-1">Como funcionam as regras OPA (Open Policy Agent)?</h4>
                      <p className="text-slate-400 text-[10px] leading-relaxed">
                        O Open Policy Agent (OPA) utiliza uma linguagem declarativa chamada <strong>Rego</strong> para definir políticas de conformidade regulatória. Para contratos de API (OpenAPI), declaramos cláusulas que geram mensagens caso o input viole constraints.
                        No gerenciador dinâmico acima você pode <strong>editar</strong>, <strong>adicionar novas regras customizadas</strong> ou <strong>deletar/desabilitar</strong> regras pré-existentes de maneira contínua, vendo o score sofrer mutação instantaneamente!
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5 ml-1">
                    <p className="text-[10px] uppercase font-black text-slate-500 tracking-wider">Políticas REGO que estão ativas agora:</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 font-mono text-[9px]">
                      {rules.filter(r => r.enabled).map(rule => (
                        <div key={rule.id} className="bg-slate-950 p-2 rounded border border-slate-800 flex flex-col gap-1">
                          <span className="text-indigo-400 font-bold">{rule.name}</span>
                          <span className="text-slate-550 truncate text-[8.5px] italic">Ref: {rule.category.toUpperCase()}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Sticky Tips bar inside terminal footer */}
            <div className="h-8 border-t border-slate-800 bg-slate-950 px-4 flex items-center gap-1.5 shrink-0 text-[10px] font-sans">
              <Lightbulb className="w-3.5 h-3.5 text-amber-400 animate-pulse shrink-0" />
              <div className="text-slate-400 font-medium truncate flex-1 leading-normal">
                {aiSuggestions.length > 0 ? aiSuggestions[0] : "Dica: Tente mudar o seletor 'Com Erros' ou 'Legado Seguro' no topo do arquivo OAS para ver reações."}
              </div>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
};

