// Ignition Execution Context Builder

import { supabaseAdmin } from '@/lib/db/supabase'
import { parseManifest } from '../parser'
import { ExecutionContext } from './types'
import { SkillManifest, PermissionType } from '../types'

interface BuildContextOptions {
  installationId: string
  input?: Record<string, any>
}

interface BuildContextResult {
  success: boolean
  context?: ExecutionContext
  error?: string
}

/**
 * Build the execution context for a skill
 * Loads all necessary data from the database
 */
export async function buildExecutionContext(
  options: BuildContextOptions
): Promise<BuildContextResult> {
  const { installationId, input = {} } = options

  try {
    // Load installation with skill data
    const { data: installation, error: installError } = await supabaseAdmin
      .from('skill_installations')
      .select(`
        *,
        skill:skills(*)
      `)
      .eq('id', installationId)
      .single()

    if (installError || !installation) {
      return {
        success: false,
        error: installError?.message || 'Installation not found',
      }
    }

    // Check installation status
    if (installation.status !== 'installed') {
      return {
        success: false,
        error: `Skill is not in installed state (current: ${installation.status})`,
      }
    }

    const skill = installation.skill
    if (!skill) {
      return {
        success: false,
        error: 'Skill data not found',
      }
    }

    // Parse manifest
    const parseResult = parseManifest(skill.manifest)
    if (!parseResult.success || !parseResult.manifest) {
      return {
        success: false,
        error: `Invalid manifest: ${parseResult.errors?.join(', ')}`,
      }
    }

    const manifest: SkillManifest = parseResult.manifest

    // Load onboarding data
    const { data: onboardingRows } = await supabaseAdmin
      .from('skill_onboarding')
      .select('field_name, field_value')
      .eq('installation_id', installationId)

    const onboardingData: Record<string, string> = {}
    if (onboardingRows) {
      for (const row of onboardingRows) {
        onboardingData[row.field_name] = row.field_value
      }
    }

    // Build context
    const context: ExecutionContext = {
      installationId,
      userId: installation.user_id,
      skillId: skill.id,
      skillSlug: skill.slug,

      config: installation.config || {},
      environment: installation.environment || {},
      permissions: (installation.permissions_granted || []) as PermissionType[],

      manifest,

      variables: {},
      input,

      onboardingData,
    }

    return {
      success: true,
      context,
    }
  } catch (err) {
    console.error('Error building execution context:', err)
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Unknown error',
    }
  }
}

/**
 * Resolve a template string with context variables
 * Supports {{variable}} syntax
 */
export function resolveTemplate(
  template: string,
  context: ExecutionContext
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
    // Check in order: variables, input, onboardingData, config, environment
    if (key in context.variables) {
      const value = context.variables[key]
      return typeof value === 'object' ? JSON.stringify(value) : String(value)
    }
    if (key in context.input) {
      const value = context.input[key]
      return typeof value === 'object' ? JSON.stringify(value) : String(value)
    }
    if (key in context.onboardingData) {
      return context.onboardingData[key]
    }
    if (key in context.config) {
      const value = context.config[key]
      return typeof value === 'object' ? JSON.stringify(value) : String(value)
    }
    if (key in context.environment) {
      return context.environment[key]
    }
    // Return original if not found
    return match
  })
}

/**
 * Resolve all template strings in an object recursively
 */
export function resolveObjectTemplates(
  obj: any,
  context: ExecutionContext
): any {
  if (typeof obj === 'string') {
    return resolveTemplate(obj, context)
  }
  if (Array.isArray(obj)) {
    return obj.map((item) => resolveObjectTemplates(item, context))
  }
  if (obj && typeof obj === 'object') {
    const result: Record<string, any> = {}
    for (const [key, value] of Object.entries(obj)) {
      result[key] = resolveObjectTemplates(value, context)
    }
    return result
  }
  return obj
}

/**
 * Evaluate a condition expression against context
 * For security, only allows simple property access and comparisons
 */
export function evaluateCondition(
  condition: string,
  context: ExecutionContext
): boolean {
  try {
    // Create a safe evaluation context
    const evalContext = {
      config: context.config,
      input: context.input,
      variables: context.variables,
      onboarding: context.onboardingData,
      env: context.environment,
    }

    // Simple pattern matching for common conditions
    // e.g., "config.custom_domain && config.custom_domain.length > 0"

    // Replace variable references with actual values
    let safeCondition = condition
      .replace(/config\.(\w+)/g, (_, key) => JSON.stringify(context.config[key] ?? null))
      .replace(/input\.(\w+)/g, (_, key) => JSON.stringify(context.input[key] ?? null))
      .replace(/variables\.(\w+)/g, (_, key) => JSON.stringify(context.variables[key] ?? null))
      .replace(/onboarding\.(\w+)/g, (_, key) => JSON.stringify(context.onboardingData[key] ?? null))
      .replace(/env\.(\w+)/g, (_, key) => JSON.stringify(context.environment[key] ?? null))

    // Evaluated by a small parser that only knows literals, comparisons,
    // && || ! and .length — never by running the text as code, because the
    // condition comes from a manifest a user can write.
    return Boolean(evalSimpleExpression(safeCondition))
  } catch (err) {
    console.warn('Error evaluating condition:', condition, err)
    return false
  }
}

/**
 * Store a variable in the execution context
 */
export function setContextVariable(
  context: ExecutionContext,
  key: string,
  value: any
): void {
  context.variables[key] = value
}

/**
 * Get a variable from execution context
 * Searches in order: variables, input, onboardingData, config, environment
 */
export function getContextVariable(
  context: ExecutionContext,
  key: string
): any {
  if (key in context.variables) return context.variables[key]
  if (key in context.input) return context.input[key]
  if (key in context.onboardingData) return context.onboardingData[key]
  if (key in context.config) return context.config[key]
  if (key in context.environment) return context.environment[key]
  return undefined
}


/* ───────── evalSimpleExpression: a whitelist evaluator for skill conditions ─────────
 * Grammar:  or := and ('||' and)* ; and := not ('&&' not)* ; not := '!' not | cmp
 *           cmp := unary (op unary)? ; unary := primary ('.length')?
 *           primary := string | number | true | false | null | '(' or ')'
 * Anything else throws, and evaluateCondition turns a throw into false. */
type Tok = { t: 'lit'; v: unknown } | { t: 'op'; v: string }
function tokenize(src: string): Tok[] {
  const out: Tok[] = []
  const re = /\s*(?:("(?:[^"\\]|\\.)*")|('(?:[^'\\]|\\.)*')|(-?\d+(?:\.\d+)?)|(true|false|null)\b|(\.length)\b|(===|!==|==|!=|>=|<=|&&|\|\||[!<>()]))/y
  let i = 0
  while (i < src.length) {
    if (/^\s*$/.test(src.slice(i))) break
    re.lastIndex = i
    const m = re.exec(src)
    if (!m) throw new Error('unsupported token')
    i = re.lastIndex
    if (m[1] !== undefined) out.push({ t: 'lit', v: JSON.parse(m[1]) })
    else if (m[2] !== undefined) out.push({ t: 'lit', v: m[2].slice(1, -1).replace(/\\(.)/g, '$1') })
    else if (m[3] !== undefined) out.push({ t: 'lit', v: Number(m[3]) })
    else if (m[4] !== undefined) out.push({ t: 'lit', v: m[4] === 'true' ? true : m[4] === 'false' ? false : null })
    else if (m[5] !== undefined) out.push({ t: 'op', v: '.length' })
    else out.push({ t: 'op', v: m[6] })
  }
  return out
}
export function evalSimpleExpression(src: string): unknown {
  const toks = tokenize(src)
  let p = 0
  const peek = () => toks[p]
  const isOp = (v: string) => peek()?.t === 'op' && peek()!.v === v
  const take = (v: string) => { if (!isOp(v)) throw new Error(`expected ${v}`); p++ }
  function primary(): unknown {
    const tk = peek()
    if (!tk) throw new Error('unexpected end')
    if (tk.t === 'lit') { p++; return tk.v }
    if (tk.v === '(') { p++; const v = or(); take(')'); return v }
    throw new Error('unexpected token')
  }
  function unary(): unknown {
    let v = primary()
    while (isOp('.length')) { p++; v = typeof v === 'string' || Array.isArray(v) ? v.length : undefined }
    return v
  }
  function cmp(): unknown {
    const a = unary()
    const tk = peek()
    if (tk?.t === 'op' && ['===', '!==', '==', '!=', '>=', '<=', '>', '<'].includes(tk.v)) {
      p++
      const b = unary()
      switch (tk.v) {
        case '===': case '==': return a === b
        case '!==': case '!=': return a !== b
        case '>=': return (a as number) >= (b as number)
        case '<=': return (a as number) <= (b as number)
        case '>': return (a as number) > (b as number)
        case '<': return (a as number) < (b as number)
      }
    }
    return a
  }
  function not(): unknown { if (isOp('!')) { p++; return !not() } return cmp() }
  function and(): unknown { let v = not(); while (isOp('&&')) { p++; const r = not(); v = v && r } return v }
  function or(): unknown { let v = and(); while (isOp('||')) { p++; const r = and(); v = v || r } return v }
  const result = or()
  if (p !== toks.length) throw new Error('trailing input')
  return result
}
