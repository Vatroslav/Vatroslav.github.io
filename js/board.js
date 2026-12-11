/* Renders the page from window.PORTFOLIO (data/projects.js). Every number is computed from that data. */
(function () {
  "use strict";

  const data = window.PORTFOLIO;
  const copy = data.copy;
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  /* Helpers */

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([key, value]) => {
      if (value !== null && value !== undefined) node.setAttribute(key, value);
    });
    (children || []).forEach((child) => {
      if (child !== null && child !== undefined) node.append(child);
    });
    return node;
  }

  /* Every link on the page leaves the site, so all of them open in a new tab. */
  function externalLink(attrs, children) {
    return el("a", { ...attrs, target: "_blank", rel: "noopener" }, children);
  }

  function byId(id) {
    return document.getElementById(id);
  }

  const ARROW_OUT = "M3.5 8.5l5-5M4.5 3.5h4v4";
  const ARROW_ON = "M1.5 6h9M7.5 3l3 3-3 3";

  function arrow(size, shape = ARROW_OUT) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    const path = document.createElementNS(ns, "path");
    Object.entries({
      "aria-hidden": "true",
      width: size,
      height: size,
      viewBox: "0 0 12 12",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.6"
    }).forEach(([key, value]) => svg.setAttribute(key, value));
    path.setAttribute("d", shape);
    svg.append(path);
    return svg;
  }

  function fill(template, values) {
    return template.replace(/\{(\w+)\}/g, (match, key) => (key in values ? values[key] : match));
  }

  function monthKey(month) {
    const [year, number] = month.split("-").map(Number);
    return year * 12 + number - 1;
  }

  function keyLabel(key) {
    return MONTHS[key % 12] + " " + Math.floor(key / 12);
  }

  /* Computed values */

  const shownWork = data.work.concat(data.showCv && data.cv ? [data.cv] : []);
  const groups = data.afterHours.groups;
  const afterHoursItems = groups.flatMap((group) => group.items);

  /* Cell */

  function actionLabel(item) {
    if (!item.url || item.status === "private") return null;
    if (item.actionLabel) return item.actionLabel;
    if (item.status === "live") return copy.actionTry;
    return copy.actionSource;
  }

  /* A featured cell is two rows tall only when it has an image slot to fill. */
  function hasImageSlot(item) {
    return !!item.featured && (!!item.image || !!data.showImagePlaceholders);
  }

  function imageSlot(item) {
    if (item.image) {
      return el("div", { class: "slot slot--image" }, [el("img", { src: item.image, alt: item.name, loading: "lazy" })]);
    }
    if (!data.showImagePlaceholders) return null;
    return el("div", { class: "slot" }, [fill(copy.imagePlaceholder, { name: item.name })]);
  }

  /* Active: "Since Feb 2026", or "Feb 2026 ->" where that does not fit (see css/site.css).
     Finished: "Mar - Jul 2026", or "Jul 2026" within one month. */
  function whenParts(item) {
    if (item.period) return [item.period];
    if (!item.lastWorked) return null;
    const end = monthKey(item.lastWorked);
    if (!item.started) return [keyLabel(end)];
    const start = monthKey(item.started);
    if (item.active) {
      return [
        el("span", { class: "when-long" }, [fill(copy.since, { month: keyLabel(start) })]),
        el("span", { class: "when-short", "aria-hidden": "true" }, [keyLabel(start), arrow(12, ARROW_ON)])
      ];
    }
    if (start === end) return [keyLabel(end)];
    const sameYear = Math.floor(start / 12) === Math.floor(end / 12);
    return [fill(copy.range, { from: sameYear ? MONTHS[start % 12] : keyLabel(start), to: keyLabel(end) })];
  }

  function metaRow(item) {
    return el("div", { class: "meta" }, [
      el("span", { class: "meta__status" }, [
        el("span", { class: "sw sw--" + item.status, "aria-hidden": "true" }),
        copy.status[item.status]
      ])
    ]);
  }

  /* The bottom of a cell: the action on the left, the dates in the right corner. */
  function footRow(item) {
    const label = actionLabel(item);
    const parts = whenParts(item);
    if (!label && !parts) return null;
    return el("div", { class: "cell__foot" }, [
      label
        ? externalLink({ class: "action", href: item.url, "aria-label": label + ": " + item.name }, [label, arrow(12)])
        : null,
      parts
        ? el("span", { class: "meta__month" }, parts)
        : null
    ]);
  }

  function renderCell(item, headingTag, variant) {
    const classes = ["cell", "cell--" + item.status];
    if (variant) classes.push("cell--" + variant);
    if (item.featured) classes.push("cell--featured");
    if (hasImageSlot(item)) classes.push("cell--tall");
    return el("article", { class: classes.join(" "), "data-status": item.status }, [
      el("div", { class: "cell__body" }, [
        item.featured ? imageSlot(item) : null,
        metaRow(item),
        el(headingTag, { class: "cell__name" }, [item.name]),
        el("p", { class: "cell__desc" }, [item.description]),
        footRow(item)
      ])
    ]);
  }

  /* Sections. Each one fills its own mount point, so they can be moved around in index.html. */

  function renderProfile() {
    const [first, ...rest] = data.profile.name.split(" ");
    byId("profile-name").replaceChildren(first, el("br"), rest.join(" "));
    byId("profile-tagline").textContent = data.profile.tagline;
    byId("profile-links").replaceChildren(
      ...data.profile.links.map((link) =>
        externalLink({ class: "profile-link", href: link.url }, [link.label, arrow(14)])
      )
    );
  }

  function renderWork() {
    const heading = byId("work-heading");
    const count = byId("work-count");
    count.textContent = fill(copy.workCount, { count: shownWork.length });
    const node = byId("work-cells");
    const cells = shownWork.map((item) => renderCell(item, "h3", "work"));
    node.replaceChildren(...cells);
    const board = addBoard({ node, cells, items: shownWork, colsVar: "--work-cols", open: data.startOpen.work });
    addControls(board, copy.workHeading, count);
    heading.replaceChildren(board.toggle);
    node.after(board.more);
  }

  function renderBand() {
    byId("after-hours-heading").textContent = copy.afterHoursHeading;
    byId("after-hours-intro").textContent = data.afterHours.intro;
    /* Show all under the total opens every row of every After hours group.
       It hides itself, so the keyboard goes to the first group. */
    const button = el("button", { class: "show-all", type: "button" }, [copy.showAll]);
    button.addEventListener("click", () => {
      groupBoards.forEach((board) => {
        board.rows = Infinity;
        refreshBoard(board);
      });
      groupBoards[0].toggle.focus();
    });
    showAll = el("div", { class: "band__all" }, [button]);
    byId("after-hours-total").replaceChildren(
      el("span", { class: "band__count" }, [String(afterHoursItems.length)]),
      el("span", { class: "band__count-label" }, [fill(copy.totalLabel, { groups: groups.length })]),
      showAll
    );
  }

  function sortedItems(group) {
    /* Featured first, then live, archived last, otherwise the order in the data file. */
    const rank = (item) => {
      if (item.featured) return 0;
      if (item.status === "live") return 1;
      return item.status === "archived" ? 3 : 2;
    };
    return group.items.slice().sort((a, b) => rank(a) - rank(b));
  }

  /* Boards open and close, and open one row at a time.
     board.rows is how many rows are shown: 0 is closed, Infinity is all of them. */

  const boards = [];
  const groupBoards = [];
  let showAll = null;

  function addBoard({ node, cells, items, colsVar, open }) {
    const board = { node, cells, items, colsVar, rows: open ? Infinity : 0 };
    node.id = node.id || "board-" + boards.length;
    board.more = el("button", { class: "more", type: "button", "aria-controls": node.id }, []);
    board.more.addEventListener("click", () => {
      board.rows += 1;
      refreshBoard(board);
      /* Keep the keyboard on the button, or on the bar once every row is out. */
      if (board.more.hidden) board.toggle.focus();
    });
    boards.push(board);
    return board;
  }

  /* The heading opens and closes the board.
     The count is not a button, but a click on it does what a click on the heading does. */
  function addControls(board, title, count) {
    board.toggle = el(
      "button",
      { class: "toggle", type: "button", "aria-controls": board.node.id },
      [el("span", { class: "toggle__sign", "aria-hidden": "true" }), title]
    );
    board.toggle.addEventListener("click", () => {
      board.rows = board.rows > 0 ? 0 : 1;
      refreshBoard(board);
    });

    count.classList.add("is-clickable");
    count.addEventListener("click", () => board.toggle.click());
  }

  function renderGroups() {
    byId("groups").replaceChildren(
      ...groups.map((group, index) => {
        const headingId = "group-" + index;
        const items = sortedItems(group);
        const cells = items.map((item) => renderCell(item, "h4"));
        const node = el("div", { class: "board", id: "group-board-" + index }, cells);
        const board = addBoard({ node, cells, items, colsVar: "--board-cols", open: data.startOpen.groups });
        groupBoards.push(board);
        const count = el("span", { class: "group__count" }, [String(items.length)]);
        addControls(board, group.name, count);
        return el("section", { class: "group", "aria-labelledby": headingId }, [
          el("div", { class: "group__bar" }, [
            el("h3", { class: "group__title", id: headingId }, [board.toggle]),
            count
          ]),
          node,
          board.more
        ]);
      })
    );
  }

  /* Packs the items the way CSS dense auto-flow does. Returns the row each item starts in and the grid it fills.
     An item never moves when items packed after it are hidden, so a board cut after a row keeps its layout. */

  function pack(items, cols, featuredRows) {
    const grid = [];
    const isFree = (row, col) => !grid[row] || !grid[row][col];

    const rowOf = items.map((item) => {
      const width = item.featured ? Math.min(2, cols) : 1;
      const height = hasImageSlot(item) ? featuredRows : 1;
      for (let row = 0; ; row++) {
        for (let col = 0; col + width <= cols; col++) {
          let fits = true;
          for (let y = row; y < row + height; y++) {
            for (let x = col; x < col + width; x++) {
              if (!isFree(y, x)) fits = false;
            }
          }
          if (fits) {
            for (let y = row; y < row + height; y++) {
              grid[y] = grid[y] || [];
              for (let x = col; x < col + width; x++) grid[y][x] = true;
            }
            return row;
          }
        }
      }
    });

    return { rowOf, isFree, rowCount: grid.length };
  }

  /* Hides the cells below the shown rows, then fills the gaps left in the shown rows with filler cells. */
  function refreshBoard(board) {
    const styles = getComputedStyle(document.documentElement);
    const featuredRows = parseInt(styles.getPropertyValue("--featured-rows"), 10);
    const cols = parseInt(styles.getPropertyValue(board.colsVar), 10);
    const { rowOf, isFree, rowCount } = pack(board.items, cols, featuredRows);
    const shownRows = Math.min(board.rows, rowCount);

    board.cells.forEach((cell, index) => {
      cell.hidden = rowOf[index] >= shownRows;
    });

    board.node.querySelectorAll(".blank").forEach((blank) => blank.remove());
    for (let y = 0; y < shownRows; y++) {
      for (let x = 0; x < cols; x++) {
        if (isFree(y, x)) board.node.append(el("div", { class: "blank", "aria-hidden": "true" }));
      }
    }

    const left = rowOf.filter((row) => row >= shownRows).length;
    board.node.hidden = shownRows === 0;
    board.node.parentElement.classList.toggle("is-closed", shownRows === 0);
    board.toggle.setAttribute("aria-expanded", String(shownRows > 0));
    board.more.hidden = shownRows === 0 || left === 0;
    board.left = left;
    /* Show all under the total is there while any After hours group still has rows to show. */
    if (showAll) showAll.hidden = groupBoards.every((groupBoard) => groupBoard.left === 0);
    board.more.replaceChildren(copy.moreRow, el("span", { class: "more__left" }, [fill(copy.moreLeft, { count: left })]));
  }

  function refreshBoards() {
    boards.forEach(refreshBoard);
  }

  function renderChips() {
    const mount = byId("status-chips");
    const statuses = Object.keys(copy.status);
    let picked = null;

    function apply() {
      buttons.forEach((button, index) => {
        button.setAttribute("aria-pressed", String(statuses[index] === picked));
      });
      byId("groups").querySelectorAll(".cell").forEach((cell) => {
        cell.classList.toggle("is-dim", picked !== null && cell.dataset.status !== picked);
      });
    }

    const buttons = statuses.map((status) => {
      const count = afterHoursItems.filter((item) => item.status === status).length;
      const button = el("button", { class: "chip", type: "button", "aria-pressed": "false" }, [
        el("span", { class: "sw sw--" + status, "aria-hidden": "true" }),
        copy.status[status],
        el("span", { class: "chip__count" }, [String(count)])
      ]);
      button.addEventListener("click", () => {
        picked = picked === status ? null : status;
        apply();
      });
      return button;
    });

    mount.setAttribute("role", "group");
    mount.setAttribute("aria-label", copy.chipsLabel);
    mount.replaceChildren(...buttons);
  }

  function renderFooter() {
    byId("footer-text").textContent = data.footer;
    byId("footer-links").replaceChildren(
      ...data.profile.links.map((link) => externalLink({ href: link.url }, [link.label]))
    );
  }

  renderProfile();
  renderWork();
  renderBand();
  renderChips();
  renderGroups();
  renderFooter();
  refreshBoards();

  /* These two widths match the breakpoints in css/tokens.css. */
  ["(min-width: 1024px)", "(min-width: 640px)"].forEach((query) => {
    window.matchMedia(query).addEventListener("change", refreshBoards);
  });
})();
