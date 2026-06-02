/**
 * Lead send queue.
 * - Batches of 1–3:  process with normal 8s WA delay between sends
 * - Batches of 4+:   enforce 30s between each lead to protect the number
 */
const BATCH_THRESHOLD = 3
const BULK_DELAY_MS   = 30_000   // 30s between sends in a large batch
const SMALL_DELAY_MS  = 1_000    // 1s buffer between small-batch sends

class SendQueue {
  constructor() {
    this._q           = []    // { leadId, req, batchSize }
    this._running     = false
    this._batchSize   = 0     // set when a new batch is kicked off
    this._processLeadFn = null
  }

  /** Must call once before using the queue */
  init(processLeadFn) {
    this._processLeadFn = processLeadFn
  }

  /**
   * Enqueue one or many leads.
   * batchSize: total number of leads being added right now (so the queue
   * knows whether this is a bulk upload or a single manual entry).
   */
  add(leadId, req, batchSize = 1) {
    const isNewBatch = this._q.length === 0 && !this._running
    this._q.push({ leadId, req, batchSize })

    // Only update batch tracking at the start of a new batch
    if (isNewBatch) this._batchSize = batchSize

    if (!this._running) this._next()
  }

  get pending() { return this._q.length }

  async _next() {
    if (!this._q.length) { this._running = false; return }
    this._running = true

    const { leadId, req, batchSize } = this._q.shift()

    // Refresh batch size if a new bigger batch arrives mid-queue
    if (batchSize > this._batchSize) this._batchSize = batchSize

    try {
      await this._processLeadFn(leadId, req)
    } catch (e) {
      console.error(`[Queue] Lead ${leadId} error:`, e.message)
    }

    if (this._q.length === 0) {
      this._running   = false
      this._batchSize = 0
      return
    }

    const isBulk  = this._batchSize > BATCH_THRESHOLD
    const delay   = isBulk ? BULK_DELAY_MS : SMALL_DELAY_MS

    if (isBulk) {
      console.log(`[Queue] Bulk mode — waiting 30s before next send (${this._q.length} remaining)`)
    }

    setTimeout(() => this._next(), delay)
  }
}

module.exports = new SendQueue()
