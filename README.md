# 🛡️ Garimpário - Segurança e Infraestrutura (PostgreSQL RLS)

Este documento detalha a configuração das políticas de segurança de nível de linha (**Row Level Security - RLS**) implementadas no banco de dados PostgreSQL do projeto **Garimpário**, utilizando o **Supabase**.

A implementação do RLS garante que os dados dos usuários e a integridade da plataforma sejam preservados, permitindo que apenas usuários autorizados acessem ou modifiquem informações específicas.

---

## 📋 Visão Geral da Segurança

O projeto utiliza uma arquitetura de segurança baseada em **Papéis (Roles)** e **Políticas (Policies)**. Existem dois níveis principais de acesso:

1.  **Público (Anon):** Acesso de leitura para visualização de produtos e categorias.
2.  **Autenticado (Authenticated):** Usuários logados que podem gerenciar seu próprio carrinho e perfil.
3.  **Administrador (Admin):** Usuário com privilégios totais para gerenciar o catálogo e configurações do site.

---

## 🔐 Políticas por Tabela

### 1. Produtos (`products`)
A tabela de produtos é o coração do marketplace. A segurança é configurada para permitir a vitrine pública, mas restringir a edição.

| Operação | Política | Descrição |
| :--- | :--- | :--- |
| **SELECT** | `true` | Qualquer visitante (logado ou não) pode visualizar os produtos. |
| **INSERT** | `is_admin()` | Apenas administradores podem cadastrar novos produtos. |
| **UPDATE** | `is_admin()` | Apenas administradores podem editar informações de produtos. |
| **DELETE** | `is_admin()` | Apenas administradores podem remover produtos do catálogo. |

### 2. Carrinho de Compras (`cart_items`)
O carrinho é estritamente pessoal. O RLS garante que um usuário nunca veja ou manipule o carrinho de outro.

| Operação | Política | Descrição |
| :--- | :--- | :--- |
| **SELECT** | `auth.uid() = user_id` | O usuário só vê os itens que ele mesmo adicionou. |
| **INSERT** | `auth.uid() = user_id` | O usuário só pode adicionar itens para o seu próprio ID. |
| **UPDATE** | `auth.uid() = user_id` | O usuário só pode alterar a quantidade dos seus próprios itens. |
| **DELETE** | `auth.uid() = user_id` | O usuário só pode remover itens do seu próprio carrinho. |

### 3. Perfis de Usuário (`profiles`)
Protege os dados sensíveis dos clientes cadastrados.

| Operação | Política | Descrição |
| :--- | :--- | :--- |
| **SELECT** | `auth.uid() = user_id` | Usuários podem ver seus próprios dados de perfil. |
| **UPDATE** | `auth.uid() = user_id` | Usuários podem atualizar apenas suas próprias informações. |

### 4. Categorias e Configurações (`categories`, `settings`)
Tabelas de suporte que mantêm a estrutura do site.

*   **Leitura:** Pública para garantir o funcionamento da interface.
*   **Escrita/Edição:** Restrita exclusivamente ao papel de `admin`.

---

## 🛠️ Implementação Técnica (SQL)

As políticas foram aplicadas utilizando comandos SQL diretamente no Supabase. Abaixo, um exemplo da lógica utilizada para a tabela de produtos:

```sql
-- Habilitar RLS na tabela
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

-- Criar política de visualização pública
CREATE POLICY "Produtos são visíveis para todos" 
ON public.products FOR SELECT 
USING (true);

-- Criar política de gerenciamento para Admins
CREATE POLICY "Apenas admins gerenciam produtos" 
ON public.products FOR ALL 
TO authenticated 
USING (
  auth.uid() IN (SELECT user_id FROM user_roles WHERE role = 'admin')
);
```

### Função de Verificação de Admin
Para simplificar a gestão, utilizamos uma função personalizada `has_role` ou verificação direta via tabela `user_roles`:

```sql
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean AS $$
BEGIN
  RETURN (
    SELECT EXISTS (
      SELECT 1 FROM public.user_roles 
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

---

## 📦 Armazenamento de Imagens (Storage)

As políticas de RLS também se estendem ao bucket de imagens (`product-images`):

*   **Visualização:** Pública para todas as imagens de produtos.
*   **Upload/Exclusão:** Permitido apenas para usuários autenticados com o papel de `admin`.

---

## 🚀 Como Replicar

Para aplicar estas configurações em um novo ambiente, execute os scripts contidos em `supabase/migrations` ou utilize o arquivo consolidado de configuração do banco de dados mencionado no guia de instalação principal.

---
*Documentação gerada para o projeto Garimpário - Marketplace de Moda Circular.*
