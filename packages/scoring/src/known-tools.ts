// The built-in tools of the hosts that read `allowed-tools` or an agent's `tools`, and their earlier names, which a
// host may still accept. A changed list measures something else, so it needs a new rubric version.
const knownTools: ReadonlySet<string> = new Set([
  // Claude Code: https://code.claude.com/docs/en/tools-reference
  'Agent',
  'Artifact',
  'AskUserQuestion',
  'Bash',
  'CronCreate',
  'CronDelete',
  'CronList',
  'Edit',
  'EndConversation',
  'EnterPlanMode',
  'EnterWorktree',
  'ExitPlanMode',
  'ExitWorktree',
  'Glob',
  'Grep',
  'ListAgents',
  'ListMcpResourcesTool',
  'ListPlugins',
  'ListSkills',
  'LSP',
  'Monitor',
  'NotebookEdit',
  'PowerShell',
  'PushNotification',
  'Read',
  'ReadMcpResourceTool',
  'RemoteTrigger',
  'REPL',
  'ScheduleWakeup',
  'SearchPlugins',
  'SearchSkills',
  'SendMessage',
  'SendUserFile',
  'Skill',
  'TaskCreate',
  'TaskGet',
  'TaskList',
  'TaskOutput',
  'TaskStop',
  'TaskUpdate',
  'TodoWrite',
  'ToolSearch',
  'WebFetch',
  'WebSearch',
  'Workflow',
  'Write',
  // Earlier Claude Code names.
  'Task',
  'MultiEdit',
  'LS',
  'NotebookRead',
  'TodoRead',
  'BashOutput',
  'KillShell',
  'KillBash',
  'SlashCommand',
  // OpenCode: https://opencode.ai/docs/tools, with its earlier bash, list, todowrite and todoread.
  'read',
  'glob',
  'grep',
  'edit',
  'write',
  'patch',
  'shell',
  'webfetch',
  'websearch',
  'question',
  'skill',
  'subagent',
  'bash',
  'list',
  'todowrite',
  'todoread',
  // Gemini CLI: https://geminicli.com/docs/reference/tools/, with its earlier search_file_content and save_memory.
  'activate_skill',
  'ask_user',
  'complete_task',
  'enter_plan_mode',
  'exit_plan_mode',
  'get_internal_docs',
  'google_web_search',
  'grep_search',
  'list_directory',
  'list_mcp_resources',
  'read_file',
  'read_many_files',
  'read_mcp_resource',
  'replace',
  'run_shell_command',
  'tracker_add_dependency',
  'tracker_create_task',
  'tracker_get_task',
  'tracker_list_tasks',
  'tracker_update_task',
  'tracker_visualize',
  'update_topic',
  'web_fetch',
  'write_file',
  'write_todos',
  'search_file_content',
  'save_memory',
  // Antigravity names no full list; these are the tools https://antigravity.google/docs/subagents and
  // https://antigravity.google/docs/build-plugins/ name, beside read_file and write_file above.
  'call_mcp_tool',
  'edit_file',
  'invoke_subagent',
  'run_command',
  'search_web',
  'send_message',
]);

// A tool name with an optional rule, such as `Bash(git diff:*)`; names are split on commas or spaces outside the rule.
const tool = /([A-Za-z_][\w-]*)(?:\([^)]*\))?/g;
const toolName = /([A-Za-z_][\w-]*)/g;

/** The tool names an `allowed-tools` or `tools` field names, without their rules. */
export function toolNames(value: string | string[] | undefined): string[] {
  const text = Array.isArray(value) ? value.join(',') : (value ?? '');
  // No rule closes after the last `)`, so names there are read without one: `\([^)]*\)` would scan to the end at each `(`.
  const end = text.lastIndexOf(')') + 1;
  return [...text.slice(0, end).matchAll(tool), ...text.slice(end).matchAll(toolName)].map(([, name = '']) => name);
}

/**
 * The names of an `allowed-tools` or `tools` field that no host defines, which raise the `unknown-tool` flag; an MCP
 * tool, `mcp__<server>__<tool>`, is the server's to define.
 */
export function unknownTools(value: string | string[] | undefined): string[] {
  return [...new Set(toolNames(value).filter((name) => !name.startsWith('mcp__') && !knownTools.has(name)))];
}
