import { test, expect } from '@playwright/test';

const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <title>Demo UI</title>
  </head>
  <body>
    <h1>Demo Shop</h1>
    <ul id="product-list">
      <li>Widget</li>
      <li>Gadget</li>
      <li>Doohickey</li>
    </ul>
    <button id="counter" type="button">Count: 0</button>
    <form id="login-form">
      <input id="username" placeholder="Username" />
      <input id="password" type="password" placeholder="Password" />
      <button type="submit">Sign in</button>
    </form>
    <p id="message"></p>
    <label><input id="toggle" type="checkbox" /> Newsletter</label>
    <span id="toggle-state">off</span>
    <select id="colour">
      <option value="">Choose a colour</option>
      <option value="red">Red</option>
      <option value="green">Green</option>
      <option value="blue">Blue</option>
    </select>
    <input id="todo-input" placeholder="New todo" />
    <button id="add-todo" type="button">Add todo</button>
    <ul id="todo-list"></ul>
  </body>
</html>`;

test.beforeEach(async ({ page }) => {
  await page.setContent(html);
  await page.evaluate(() => {
    let count = 0;
    const counter = document.getElementById('counter') as HTMLButtonElement;
    counter.addEventListener('click', () => {
      count += 1;
      counter.textContent = `Count: ${count}`;
    });

    const form = document.getElementById('login-form') as HTMLFormElement;
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const username = (document.getElementById('username') as HTMLInputElement).value;
      document.getElementById('message')!.textContent = `Signed in as ${username}`;
    });

    const toggle = document.getElementById('toggle') as HTMLInputElement;
    toggle.addEventListener('change', () => {
      document.getElementById('toggle-state')!.textContent = toggle.checked ? 'on' : 'off';
    });

    const addTodo = document.getElementById('add-todo') as HTMLButtonElement;
    addTodo.addEventListener('click', () => {
      const input = document.getElementById('todo-input') as HTMLInputElement;
      const text = input.value.trim();
      if (!text) return;
      const item = document.createElement('li');
      item.textContent = text;
      document.getElementById('todo-list')!.appendChild(item);
      input.value = '';
    });
  });
});

test('heading is visible', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Demo Shop' })).toBeVisible();
});

test('product list has 3 items', async ({ page }) => {
  await expect(page.locator('#product-list li')).toHaveCount(3);
});

test('click counter increments', async ({ page }) => {
  const counter = page.locator('#counter');
  await counter.click();
  await expect(counter).toHaveText('Count: 1');
  await counter.click();
  await expect(counter).toHaveText('Count: 2');
});

test('fills the login form', async ({ page }) => {
  await page.locator('#username').fill('alice');
  await page.locator('#password').fill('secret');
  await expect(page.locator('#username')).toHaveValue('alice');
  await expect(page.locator('#password')).toHaveValue('secret');
});

test('form submit shows message', async ({ page }) => {
  await page.locator('#username').fill('alice');
  await page.locator('#password').fill('secret');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.locator('#message')).toHaveText('Signed in as alice');
});

test('toggles the checkbox', async ({ page }) => {
  const toggle = page.locator('#toggle');
  await toggle.check();
  await expect(page.locator('#toggle-state')).toHaveText('on');
  await toggle.uncheck();
  await expect(page.locator('#toggle-state')).toHaveText('off');
});

test('selects a colour option', async ({ page }) => {
  const colour = page.locator('#colour');
  await colour.selectOption('green');
  await expect(colour).toHaveValue('green');
});

test('adds a todo item', async ({ page }) => {
  await page.locator('#todo-input').fill('Buy milk');
  await page.getByRole('button', { name: 'Add todo' }).click();
  await expect(page.locator('#todo-list li')).toHaveCount(1);
  await expect(page.locator('#todo-list li')).toHaveText('Buy milk');
});
