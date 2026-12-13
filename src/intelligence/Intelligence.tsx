import { useEffect, useRef, useState } from 'react'
import { Icon } from '../desktop/Icons'
import { useLocale } from '../locale/context'
import { endpoint, loadHistory, maxPrompt, saveHistory, streamAnswer } from './chat'
import type { Conversation, History, Message, Mode } from './chat'
import { CopyText, ResponseText } from './Response'
import './intelligence.css'

const emptyMessages: Message[] = []

export function Intelligence() {
  const { t } = useLocale()
  const [history, setHistory] = useState(loadHistory)
  const current = useRef(history)
  const [service, setService] = useState<'checking' | 'offline' | 'unavailable' | 'configured'>('checking')
  const [check, retryCheck] = useState(0)
  const [access, setAccess] = useState('')
  const [mode, setMode] = useState<Mode>('chat')
  const [draft, setDraft] = useState('')
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)
  const [replacing, setReplacing] = useState(false)
  const [notice, setNotice] = useState('')
  const [storageFailed, setStorageFailed] = useState(false)
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState('')
  const [confirm, setConfirm] = useState<'one' | 'all' | null>(null)
  const active = history.conversations.find(chat => chat.id === history.active)
  const messages = active?.messages ?? emptyMessages
  const generation = useRef<AbortController | null>(null)
  const composer = useRef<HTMLTextAreaElement>(null)
  const transcript = useRef<HTMLDivElement>(null)
  const follow = useRef(true)
  const isAvailable = service === 'configured'

  const privacy = t('Messages you send are processed by OpenAI models. Avoid sharing sensitive information. Chat history is stored in this browser.', '消息内容将由 OpenAI 模型处理，请勿提交敏感信息；对话记录仅保存在本地浏览器中。')
  const status = service === 'checking' ? t('Checking service…', '正在检测服务状态…')
    : service === 'offline' ? t('You’re offline', '当前离线')
    : isAvailable ? t('Access code required', '请输入访问码') : t('AI service unavailable', 'AI 服务暂不可用')

  useEffect(() => {
    const request = new AbortController()
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(6000)])
    void fetch(endpoint, { cache: 'no-store', signal })
      .then(async response => response.ok && (await response.json()).available === true)
      .then(available => { if (!request.signal.aborted) setService(available ? 'configured' : 'unavailable') })
      .catch(() => { if (!request.signal.aborted) setService(navigator.onLine ? 'unavailable' : 'offline') })
    return () => request.abort()
  }, [check])

  useEffect(() => {
    const reconnect = () => { setService('checking'); retryCheck(value => value + 1) }
    const disconnected = () => setService('offline')
    window.addEventListener('online', reconnect)
    window.addEventListener('offline', disconnected)
    return () => {
      window.removeEventListener('online', reconnect)
      window.removeEventListener('offline', disconnected)
    }
  }, [])

  useEffect(() => () => {
    generation.current?.abort()
    generation.current = null
  }, [])

  useEffect(() => {
    const node = transcript.current
    if (node && follow.current) node.scrollTop = node.scrollHeight
  }, [messages, reply, busy])

  function commit(next: History) {
    current.current = next
    setHistory(next)
    setStorageFailed(!saveHistory(next))
  }

  function select(id: string) {
    commit({ ...current.current, active: id })
    setDraft('')
    setNotice('')
    setEditing(false)
    setConfirm(null)
    follow.current = true
  }

  function storeChat(chat: Conversation) {
    const others = current.current.conversations.filter(item => item.id !== chat.id)
    commit({ ...current.current, active: chat.id, conversations: [chat, ...others].slice(0, 12) })
  }

  function removeChats() {
    if (generation.current) return
    const remaining = confirm === 'all' ? [] : current.current.conversations.filter(chat => chat.id !== history.active)
    commit({ ...current.current, active: remaining[0]?.id ?? '', conversations: remaining })
    setConfirm(null)
    setEditing(false)
    setNotice('')
    setDraft('')
  }

  function rename() {
    if (!active || !title.trim() || generation.current) return
    commit({ ...current.current, conversations: current.current.conversations.map(chat => chat.id === active.id ? { ...chat, title: title.trim() } : chat) })
    setEditing(false)
  }

  function errorMessage(error: unknown) {
    if (!navigator.onLine) return t('You’re offline. Reconnect, then retry.', '当前网络离线，恢复连接后可重试。')
    switch (error instanceof Error ? error.message : '') {
      case 'access': return t('The access code was rejected.', '访问码不正确。')
      case 'limit': return t('The request limit was reached or the service is busy. Try again later.', '请求次数已达上限或服务正忙，请稍后再试。')
      case 'unavailable': return t('The AI service is unavailable right now.', 'AI 服务当前不可用。')
      case 'timeout': return t('The response timed out. You can retry.', '响应超时，请重试。')
      default: return t('The response could not be completed. You can retry.', '生成未完成，请重试。')
    }
  }

  async function generate(chat: Conversation, turns: Message[], replace = false) {
    if (!isAvailable || !access.trim() || generation.current) return
    const controller = new AbortController()
    generation.current = controller
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(55_000)])
    let answer = ''
    let complete = false
    setReply('')
    setBusy(true)
    setReplacing(replace)
    setNotice('')
    follow.current = true
    if (!replace) storeChat({ ...chat, messages: turns })
    try {
      const limited = await streamAnswer(mode, turns, access.trim(), signal, delta => {
        answer += delta
        if (generation.current === controller) setReply(answer)
      })
      complete = true
      if (limited && generation.current === controller) setNotice(t('The response reached its length limit.', '回答已达到单次长度上限。'))
    } catch (error) {
      if (generation.current === controller) setNotice(controller.signal.aborted ? t('Generation stopped.', '已停止生成。') : errorMessage(signal.aborted ? signal.reason : error))
    } finally {
      if (generation.current === controller) {
        if (answer.trim() && (complete || !replace)) storeChat({ ...chat, messages: [...turns, { role: 'assistant', content: answer }] })
        generation.current = null
        setReply('')
        setBusy(false)
        setReplacing(false)
      }
    }
  }

  function send(value: string) {
    const prompt = value.trim()
    if (!prompt || prompt.length > maxPrompt || !isAvailable || !access.trim() || generation.current) return
    if (!active && history.conversations.length >= 12) {
      setNotice(t('Delete a conversation before starting another.', '请先删除一条旧对话，再新建对话。'))
      return
    }
    const chat = active ?? { id: crypto.randomUUID(), title: prompt.replace(/\s+/g, ' ').slice(0, 72), messages: [] }
    const previous = messages.at(-1)?.role === 'user' ? messages.slice(0, -1) : messages
    void generate(chat, [...previous.slice(-18), { role: 'user', content: prompt }])
    setDraft('')
  }

  const badge = <span className="ki-mark"><Icon name="intelligence" /></span>
  const statusControl = <div className="ki-status"><span role="status">{status}</span>
    {service === 'unavailable' && <button className="ki-quiet" type="button" onClick={() => { setService('checking'); retryCheck(value => value + 1) }}>{t('Check again', '重新检查')}</button>}
  </div>

  if (!history.welcomed) return <article className="ki-app ki-welcome">
    <div className="ki-intro">
      {badge}
      <span className="ki-provider">{t('Powered by OpenAI', '由 OpenAI 模型驱动')}</span>
      <h3>{t('Meet KennyOS Intelligence.', '认识 KennyOS Intelligence。')}</h3>
      <p className="ki-tagline">{t('Curiosity starts here.', '从好奇出发。')}</p>
      <p>{t('A real conversational AI, built into KennyOS. Ask questions, explore ideas, or work through a problem.', '内置于 KennyOS 的真实对话助手。你可以随时提问、梳理思路，或探讨具体问题。')}</p>
      {statusControl}
      <button type="button" className="ki-primary" onClick={() => commit({ ...current.current, welcomed: true })}>{t('Start a conversation →', '开始对话 →')}</button>
      <p className="ki-privacy">{privacy}</p>
    </div>
  </article>

  const prompts = [
    t('What can I explore in KennyOS?', 'KennyOS 里可以探索哪些内容？'),
    t('How do I make race strategy calls in PITWALL?', '在 PITWALL 中如何制定正赛策略？'),
    t('How does Atlas Research map a question?', 'Atlas Research 如何把问题整理成图谱？'),
    t('What did Kenny build for GTA V?', 'Kenny 为 GTA V 做过哪些模组？'),
  ]

  return <article className="ki-app"><div className="ki-layout">
    <aside className="ki-sidebar">
      <button type="button" className="ki-primary" disabled={busy} onClick={() => select('')}>＋ {t('New Chat', '新建对话')}</button>
      <label className="ki-mobile-history">{t('Conversations', '对话历史')}
        <select value={history.active} disabled={busy} onChange={event => select(event.target.value)}>
          <option value="">{t('New Chat', '新建对话')}</option>
          {history.conversations.map(chat => <option key={chat.id} value={chat.id}>{chat.title}</option>)}
        </select>
      </label>
      <nav className="ki-history" aria-label={t('Recent conversations', '最近对话')}>
        {history.conversations.map(chat => <button key={chat.id} type="button" disabled={busy} aria-current={chat.id === history.active ? 'true' : undefined} onClick={() => select(chat.id)}>{chat.title}</button>)}
      </nav>
      {!!history.conversations.length && <button type="button" className="ki-quiet" disabled={busy} onClick={() => setConfirm('all')}>{t('Clear all chats', '清空全部对话')}</button>}
    </aside>
    <div className="ki-main">
      <header className="ki-bar">
        <div>{badge}<strong>Intelligence</strong><span className="ki-provider">{t('OpenAI', 'OpenAI 模型')}</span></div>
        <label>{t('Mode', '模式')} <select value={mode} disabled={busy} onChange={event => setMode(event.target.value as Mode)}>
          <option value="chat">{t('Chat', '聊天')}</option><option value="reasoning">{t('Reasoning', '推理')}</option>
        </select></label>
      </header>
      <div className="ki-options">
        {statusControl}
        {isAvailable && <div className="ki-access-hint">
          <label className="ki-access">
            {t('Access code', '访问码')}
            <input type="password" autoComplete="off" aria-describedby="ki-birthday-hint" value={access} maxLength={128} disabled={busy} onChange={event => setAccess(event.target.value)} />
          </label>
          <small id="ki-birthday-hint">{t('Hint: Kenny was born in 2008.', '提示：Kenny 出生于 2008 年。')}</small>
        </div>}
        {active && <div className="ki-chat-actions">
          <button type="button" className="ki-quiet" disabled={busy} onClick={() => { setTitle(active.title); setEditing(true) }}>{t('Rename', '重命名')}</button>
          <button type="button" className="ki-quiet" disabled={busy} onClick={() => setConfirm('one')}>{t('Delete chat', '删除对话')}</button>
        </div>}
        {editing && <form className="ki-confirm" onSubmit={event => { event.preventDefault(); rename() }}>
          <input aria-label={t('Conversation title', '对话标题')} value={title} onChange={event => setTitle(event.target.value)} maxLength={72} required />
          <button className="ki-quiet" disabled={busy}>{t('Save', '保存')}</button>
          <button type="button" className="ki-quiet" onClick={() => setEditing(false)}>{t('Cancel', '取消')}</button>
        </form>}
        {confirm && <div className="ki-confirm"><span>{confirm === 'all' ? t('Delete all chats?', '删除全部对话？') : t('Delete this chat?', '删除这条对话？')}</span>
          <button type="button" className="ki-quiet" disabled={busy} onClick={removeChats}>{t('Confirm deletion', '确认删除')}</button>
          <button type="button" className="ki-quiet" onClick={() => setConfirm(null)}>{t('Cancel', '取消')}</button>
        </div>}
      </div>
      <div className="ki-transcript" ref={transcript} tabIndex={0} aria-label={t('Conversation', '对话内容')}
        onScroll={event => { const node = event.currentTarget; follow.current = node.scrollHeight - node.clientHeight - node.scrollTop < 48 }}>
        {!messages.length && <div className="ki-empty"><h3>{t('What are you curious about?', '今天想聊点什么？')}</h3>
          <div>{prompts.map(prompt => <button key={prompt} type="button" className="ki-prompt"
            onClick={() => { setDraft(prompt); composer.current?.focus() }}>{prompt}</button>)}</div>
        </div>}
        {(replacing ? messages.slice(0, -1) : messages).map((message, index) => <article key={index} className="ki-message" data-role={message.role}>
          <strong>{message.role === 'user' ? t('You', '你') : 'Intelligence'}</strong>
          {message.role === 'user' ? <p>{message.content}</p> : <><ResponseText text={message.content} /><CopyText value={message.content} /></>}
        </article>)}
        {busy && <article className="ki-message" data-role="assistant"><strong>Intelligence</strong>
          {reply ? <ResponseText text={reply} /> : <p>{t('Waiting for OpenAI…', '正在等待 OpenAI 模型响应…')}</p>}
        </article>}
      </div>
      <div className="ki-compose">
        {(busy || notice || storageFailed) && <p role="status">{storageFailed ? t('Browser storage is unavailable. Changes may be lost when you close the app.', '浏览器存储不可用，关闭页面后更改可能不会保留。') : notice || t('Generating response…', '正在生成回答…')}</p>}
        <form onSubmit={event => { event.preventDefault(); send(draft) }}>
          <textarea ref={composer} aria-label={t('Message', '消息')} value={draft} maxLength={maxPrompt} rows={2} placeholder={t('Ask Intelligence…', '向 Intelligence 提问…')}
            onChange={event => setDraft(event.target.value)} onKeyDown={event => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && event.keyCode !== 229) {
                event.preventDefault(); send(draft)
              }
            }} />
          <div className="ki-submit">
            {!busy && active && !!messages.length && <button type="button" className="ki-quiet" disabled={!isAvailable || !access.trim()}
              onClick={() => void generate(active, messages.at(-1)?.role === 'assistant' ? messages.slice(0, -1) : messages, messages.at(-1)?.role === 'assistant')}>{t('Regenerate response', '重新生成')}</button>}
            {busy ? <button type="button" className="ki-primary" onClick={() => generation.current?.abort()}>{t('Stop', '停止')}</button>
              : <button type="submit" className="ki-primary" disabled={!isAvailable || !access.trim() || !draft.trim()}>{t('Send', '发送')}</button>}
          </div>
        </form>
        <p className="ki-privacy">{privacy}</p>
      </div>
    </div>
  </div></article>
}
