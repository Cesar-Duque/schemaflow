import { test, expect } from "@playwright/test";
test.use({ channel: "chrome" });
for (const width of [1280, 390]) {
  test("SQL preview at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("http://127.0.0.1:5199/schemaflow/");
    await expect(page.locator(".entity")).toHaveCount(5);
    await expect(page.locator(".react-flow__edge")).toHaveCount(4);
    await page.getByRole("button", { name: /SQL/ }).click();
    await expect(page.getByLabel("SQL gerado")).toHaveValue(/FOREIGN KEY/);
  });
}
test("create, undo, redo and restore", async ({ page }) => {
  await page.goto("http://127.0.0.1:5199/schemaflow/");
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const node = page.getByRole("button", { name: "Editar stores" });
  await click("Nova tabela");
  await page.getByLabel("Nome da tabela").fill("stores");
  await click("Criar tabela");
  await expect(node).toBeVisible();
  await click("Desfazer");
  await expect(node).toHaveCount(0);
  await click("Refazer");
  await expect(node).toBeVisible();
  await page.reload();
  await expect(node).toBeVisible();
});
