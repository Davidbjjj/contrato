import React from "react";
import { OAS, Schema } from "@/src/types/oas";
import { TreeNode } from "./TreeNode";

interface VisualOasProps {
  data: OAS;
  title: string;
  subtitle?: string;
  diffAgainst?: OAS;
  onNodeClick?: (label: string, data: any, originalData?: any, path?: string[]) => void;
  selectedLabel?: string | null;
  reviewedPaths?: Set<string>;
}

export const VisualOas: React.FC<VisualOasProps> = ({ 
  data, 
  title, 
  subtitle, 
  diffAgainst, 
  onNodeClick,
  selectedLabel,
  reviewedPaths = new Set()
}) => {
  if (!data || !data.paths) {
    return (
      <div className="flex flex-col h-full bg-slate-950 border border-slate-800 rounded shadow-xl overflow-hidden p-8 text-center justify-center">
        <p className="text-slate-500 font-mono text-[10px] uppercase italic">No valid specification loaded</p>
      </div>
    );
  }

  const getStatus = (section: 'paths' | 'schemas', key: string) => {
    if (!diffAgainst || section === 'paths' && !diffAgainst.paths || section === 'schemas' && (!diffAgainst.components || !diffAgainst.components.schemas)) {
      return "unchanged";
    }
    
    if (section === 'paths') {
      if (!diffAgainst.paths[key]) return "added";
      if (JSON.stringify(data.paths[key]) !== JSON.stringify(diffAgainst.paths[key])) return "modified";
    }
    
    if (section === 'schemas') {
      if (!diffAgainst.components?.schemas?.[key]) return "added";
      if (JSON.stringify(data.components?.schemas?.[key]) !== JSON.stringify(diffAgainst.components?.schemas?.[key])) return "modified";
    }
    
    return "unchanged";
  };

  const isReviewed = (path: string[]) => reviewedPaths.has(path.join('.'));

  return (
    <div className="flex flex-col h-full bg-slate-950 border border-slate-800 rounded shadow-xl overflow-hidden">
      <div className="p-3 border-b border-slate-800 bg-slate-900/50 flex justify-between items-center">
        <div>
          <h3 className="text-[10px] font-bold text-slate-100 uppercase tracking-widest">{title}</h3>
          {subtitle && <p className="text-[9px] text-slate-500 mt-0.5 font-mono uppercase tracking-tighter">{subtitle}</p>}
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto p-1 scrollbar-thin scrollbar-thumb-slate-800">
        <TreeNode label="Paths" type="folder" level={0}>
          {Object.entries(data.paths).map(([pathKey, pathItem]) => {
            const currentPath = ['paths', pathKey];
            return (
              <TreeNode 
                key={pathKey} 
                label={pathKey} 
                type="path" 
                level={1}
                status={getStatus('paths', pathKey)}
                reviewed={isReviewed(currentPath)}
                onClick={(d) => onNodeClick?.(pathKey, d, diffAgainst?.paths?.[pathKey], currentPath)}
                selected={selectedLabel === pathKey}
                data={pathItem}
              >
                {Object.entries(pathItem).map(([method, operation]) => {
                  if (["get", "post", "put", "delete", "patch"].includes(method)) {
                    const op = operation as any;
                    const origOp = diffAgainst?.paths?.[pathKey]?.[method];
                    const opPath = [...currentPath, method];
                    return (
                      <TreeNode 
                        key={method} 
                        label={method} 
                        type="operation"
                        level={2}
                        description={op.summary}
                        reviewed={isReviewed(opPath)}
                        onClick={(d) => onNodeClick?.(`${pathKey} ${method}`, d, origOp, opPath)}
                        selected={selectedLabel === `${pathKey} ${method}`}
                        data={op}
                      >
                        {op.requestBody && (
                          <TreeNode label="Request Body" type="folder" level={3}>
                            <SchemaTree 
                              pathPrefix={[...opPath, 'requestBody', 'content', 'application/json', 'schema']}
                              schema={op.requestBody.content["application/json"]?.schema} 
                              onNodeClick={onNodeClick}
                              selectedLabel={selectedLabel}
                              originalSchema={origOp?.requestBody?.content?.["application/json"]?.schema}
                              reviewedPaths={reviewedPaths}
                              level={4}
                            />
                          </TreeNode>
                        )}
                        {op.responses && (
                          <TreeNode label="Responses" type="folder" level={3}>
                             {Object.entries(op.responses).map(([code, resp]: [string, any]) => {
                               const respPath = [...opPath, 'responses', code];
                               return (
                                 <TreeNode 
                                   key={code} label={code} type="field" description={resp.description}
                                   level={4}
                                   reviewed={isReviewed(respPath)}
                                   onClick={(d) => onNodeClick?.(code, d, origOp?.responses?.[code], respPath)}
                                   selected={selectedLabel === code}
                                   data={resp}
                                 >
                                   {resp.content?.["application/json"]?.schema && (
                                     <SchemaTree 
                                       pathPrefix={[...respPath, 'content', 'application/json', 'schema']}
                                       schema={resp.content["application/json"].schema} 
                                       onNodeClick={onNodeClick}
                                       selectedLabel={selectedLabel}
                                       originalSchema={origOp?.responses?.[code]?.content?.["application/json"]?.schema}
                                       reviewedPaths={reviewedPaths}
                                       level={5}
                                     />
                                   )}
                                 </TreeNode>
                               );
                             })}
                          </TreeNode>
                        )}
                      </TreeNode>
                    );
                  }
                  return null;
                })}
              </TreeNode>
            );
          })}
        </TreeNode>

        <TreeNode label="Components" type="folder" level={0}>
          <TreeNode label="Schemas" type="folder" level={1}>
            {data.components?.schemas && Object.entries(data.components.schemas).map(([name, schema]) => {
              const schemaPath = ['components', 'schemas', name];
              const s = schema as any;
              return (
                <TreeNode 
                  key={name} 
                  label={name} 
                  type="schema" 
                  level={2}
                  description={s.description}
                  status={getStatus('schemas', name)}
                  reviewed={isReviewed(schemaPath)}
                  onClick={(d) => onNodeClick?.(name, d, diffAgainst?.components?.schemas?.[name], schemaPath)}
                  selected={selectedLabel === name}
                  data={schema}
                >
                  <SchemaTree 
                    pathPrefix={schemaPath}
                    schema={schema} 
                    onNodeClick={onNodeClick}
                    selectedLabel={selectedLabel}
                    originalSchema={diffAgainst?.components?.schemas?.[name]}
                    reviewedPaths={reviewedPaths}
                    level={3}
                  />
                </TreeNode>
              );
            })}
          </TreeNode>
        </TreeNode>
      </div>
    </div>
  );
};

const SchemaTree: React.FC<{ 
  schema: Schema, 
  level?: number, 
  onNodeClick?: (label: string, data: any, originalData?: any, path?: string[]) => void,
  selectedLabel?: string | null,
  originalSchema?: Schema,
  pathPrefix?: string[],
  reviewedPaths?: Set<string>
}> = ({ schema, level = 0, onNodeClick, selectedLabel, originalSchema, pathPrefix = [], reviewedPaths = new Set() }) => {
  if (!schema) return null;

  const isReviewed = (path: string[]) => reviewedPaths.has(path.join('.'));

  if (schema.$ref) {
    return (
      <TreeNode 
        label={`$ref: ${schema.$ref.split('/').pop()}`} 
        type="field" 
        level={level}
        reviewed={isReviewed(pathPrefix)}
        onClick={(d) => onNodeClick?.(pathPrefix[pathPrefix.length-1] || schema.$ref!, d, originalSchema, pathPrefix)}
        selected={selectedLabel === schema.$ref}
        data={schema}
      />
    );
  }

  if (schema.type === "object" && schema.properties) {
    return (
      <>
        {Object.entries(schema.properties).map(([name, prop]) => {
          const propPath = [...pathPrefix, 'properties', name];
          const p = prop as any;
          return (
            <TreeNode 
              key={name} 
              label={name} 
              type="field" 
              level={level}
              metadata={p.type} 
              description={p.description}
              reviewed={isReviewed(propPath)}
              onClick={(d) => onNodeClick?.(name, d, originalSchema?.properties?.[name], propPath)}
              selected={selectedLabel === name}
              data={prop}
            >
              <SchemaTree 
                schema={prop} 
                level={level + 1} 
                onNodeClick={onNodeClick}
                selectedLabel={selectedLabel}
                originalSchema={originalSchema?.properties?.[name]}
                pathPrefix={propPath}
                reviewedPaths={reviewedPaths}
              />
            </TreeNode>
          );
        })}
      </>
    );
  }

  if (schema.type === "array" && schema.items) {
    const itemsPath = [...pathPrefix, 'items'];
    return (
      <TreeNode 
        label="items" type="folder" metadata="array"
        level={level}
        reviewed={isReviewed(itemsPath)}
      >
        <SchemaTree 
          schema={schema.items} 
          level={level + 1} 
          onNodeClick={onNodeClick}
          selectedLabel={selectedLabel}
          originalSchema={originalSchema?.items}
          pathPrefix={itemsPath}
          reviewedPaths={reviewedPaths}
        />
      </TreeNode>
    );
  }

  return null;
};
